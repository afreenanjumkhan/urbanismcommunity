const BASE=(import.meta.env.VITE_API_URL as string|undefined)?.replace(/\/$/,'')??'';
let token='';
export function authorization():Record<string,string>{return token?{Authorization:`Bearer ${token}`}:{}}
export async function authCall(path:string,method='GET',body?:unknown){
 if(!BASE)throw new Error('Board access is unavailable until the API is configured.');
 const res=await fetch(`${BASE}/api/v2${path}`,{method,headers:{'Content-Type':'application/json',...authorization()},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 if(!res.ok){if(res.status===401)token='';const error=await res.json().catch(()=>({}));throw new Error(error.error||'The request could not be completed. Please retry.');}
 return res.status===204?undefined:res.json();
}
export const auth={
 async me(){if(!token)return null;return authCall('/me')},
 async login(data:unknown){const result=await authCall('/auth/tokens','POST',data);token=result.token;return authCall('/me')},
 async logout(){const had=token;if(had)await authCall('/auth/tokens/current','DELETE').catch(()=>undefined);token=''},
 activate:(data:unknown)=>authCall('/auth/activations','POST',data),
 members:()=>authCall('/members'),
 invite:(data:unknown)=>authCall('/members/invitations','POST',data),
 // Members are addressed by an opaque id so emails never appear in URLs (spec 007 FR-051).
 revoke:async(emailOrId:string)=>{const list:{id:string;email:string}[]=await authCall('/members');const m=list.find(x=>x.id===emailOrId||x.email===emailOrId.trim().toLowerCase());if(!m)throw new Error('That board member was not found.');return authCall('/members/'+encodeURIComponent(m.id),'DELETE')}
};
