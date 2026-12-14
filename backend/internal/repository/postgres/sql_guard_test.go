package postgres

import (
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"strings"
	"testing"

	"github.com/starman011/urbanism/backend/internal/domain"
)

// TestSQLIsNeverBuiltFromInput fails the build when a query string is assembled from
// anything but literals and constants (spec 007 FR-015, FR-036). Values must travel as
// $n parameters. The migration runner is the one exception: it executes SQL files that
// are embedded in the binary at build time.
func TestSQLIsNeverBuiltFromInput(t *testing.T) {
	fset := token.NewFileSet()
	entries, err := os.ReadDir(".")
	if err != nil {
		t.Fatal(err)
	}
	var files []*ast.File
	consts := map[string]bool{}
	for _, e := range entries {
		n := e.Name()
		if !strings.HasSuffix(n, ".go") || strings.HasSuffix(n, "_test.go") {
			continue
		}
		f, err := parser.ParseFile(fset, n, nil, 0)
		if err != nil {
			t.Fatal(err)
		}
		files = append(files, f)
		for _, d := range f.Decls {
			if g, ok := d.(*ast.GenDecl); ok && g.Tok == token.CONST {
				for _, s := range g.Specs {
					for _, id := range s.(*ast.ValueSpec).Names {
						consts[id.Name] = true
					}
				}
			}
		}
	}
	sqlMethods := map[string]bool{"Query": true, "QueryRow": true, "Exec": true}
	checked := 0
	for _, f := range files {
		for _, d := range f.Decls {
			fn, ok := d.(*ast.FuncDecl)
			if !ok || fn.Body == nil {
				continue
			}
			ast.Inspect(fn.Body, func(n ast.Node) bool {
				call, ok := n.(*ast.CallExpr)
				if !ok || len(call.Args) < 2 {
					return true
				}
				sel, ok := call.Fun.(*ast.SelectorExpr)
				if !ok || !sqlMethods[sel.Sel.Name] {
					return true
				}
				checked++
				if fn.Name.Name == "Migrate" {
					return true
				}
				if !constantSQL(call.Args[1], consts, fn.Body) {
					t.Errorf("%s: %s in %s builds SQL from a non-constant value; pass values as $n parameters",
						fset.Position(call.Pos()), sel.Sel.Name, fn.Name.Name)
				}
				return true
			})
		}
	}
	if checked < 10 {
		t.Fatalf("guard inspected only %d calls; the scan is broken", checked)
	}
}

// constantSQL reports whether e is built only from string literals, package constants,
// and local variables that are themselves only ever assigned such expressions.
func constantSQL(e ast.Expr, consts map[string]bool, body *ast.BlockStmt) bool {
	switch x := e.(type) {
	case *ast.BasicLit:
		return x.Kind == token.STRING
	case *ast.ParenExpr:
		return constantSQL(x.X, consts, body)
	case *ast.BinaryExpr:
		return x.Op == token.ADD && constantSQL(x.X, consts, body) && constantSQL(x.Y, consts, body)
	case *ast.Ident:
		if consts[x.Name] {
			return true
		}
		assigned, ok := 0, true
		ast.Inspect(body, func(n ast.Node) bool {
			as, isAssign := n.(*ast.AssignStmt)
			if !isAssign {
				return true
			}
			for i, l := range as.Lhs {
				if id, isID := l.(*ast.Ident); isID && id.Name == x.Name && i < len(as.Rhs) {
					assigned++
					if !constantSQL(as.Rhs[i], consts, body) {
						ok = false
					}
				}
			}
			return true
		})
		return assigned > 0 && ok
	}
	return false
}

// The public notice in SQL must match the domain constant the rest of the code uses.
func TestRemovalNoticeMatchesDomain(t *testing.T) {
	if removalNotice != domain.RemovalNotice || removalAuthor != domain.RemovalAuthor {
		t.Fatalf("SQL notice %q/%q differs from domain %q/%q", removalNotice, removalAuthor, domain.RemovalNotice, domain.RemovalAuthor)
	}
}
