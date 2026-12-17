const BASE=(import.meta.env.VITE_API_URL as string|undefined)?.replace(/\/$/,'')??'';
let token='';
// Board sessions end after 30 minutes without a board request (spec 007 FR-026). The token
// is also revoked on the server, so a copy of it stops working too.
export const IDLE_LIMIT_MS=30*60*1000;
export const IDLE_MESSAGE='Signed out after 30 minutes of inactivity. Please sign in again.';
let idleTimer:ReturnType<typeof setTimeout>|undefined;
let idleSignedOut=false;
function touch(){
 if(idleTimer)clearTimeout(idleTimer);
 if(!token)return;
 idleTimer=setTimeout(()=>{void endIdle()},IDLE_LIMIT_MS);
}
async function endIdle(){
 const had=token;token='';idleSignedOut=true;
 if(had&&BASE)await fetch(`${BASE}/api/v2/auth/tokens/current`,{method:'DELETE',headers:{Authorization:`Bearer ${had}`},signal:AbortSignal.timeout(10000)}).catch(()=>undefined);
}
export function authorization():Record<string,string>{return token?{Authorization:`Bearer ${token}`}:{}}
export async function authCall(path:string,method='GET',body?:unknown){
 if(!BASE)throw new Error('Board access is unavailable until the API is configured.');
 if(idleSignedOut&&path!=='/auth/tokens'&&path!=='/auth/activations'&&!(path==='/members/requests'&&method==='POST')){idleSignedOut=false;throw new Error(IDLE_MESSAGE)}
 touch();
 const res=await fetch(`${BASE}/api/v2${path}`,{method,headers:{'Content-Type':'application/json',...authorization()},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 if(!res.ok){if(res.status===401){token='';touch()}const error=await res.json().catch(()=>({}));throw new Error(error.error||'The request could not be completed. Please retry.');}
 return res.status===204?undefined:res.json();
}
/** An API refusal that keeps its status, so callers can tell an ended sign-in from a bad file. */
export class APIError extends Error{constructor(message:string,public status:number){super(message)}}
export const auth={
 // Session files (spec 009): board members only; the details go first, then the file itself.
 async uploadMaterial(sessionId:string,details:Record<string,unknown>,file:File){
  if(!BASE)throw new Error('Uploads need the website to be connected.');
  if(idleSignedOut||!token){idleSignedOut=false;throw new APIError(IDLE_MESSAGE,401)}
  touch();
  const body=new FormData();body.append('material',JSON.stringify(details));body.append('file',file,file.name);
  let res:Response;
  try{res=await fetch(`${BASE}/api/v2/sessions/${encodeURIComponent(sessionId)}/materials`,{method:'POST',headers:authorization(),body,signal:AbortSignal.timeout(300000)})}
  catch{throw new Error('The connection was interrupted. Please try again.')}
  touch();
  // The same id is already stored: an earlier try arrived although its answer was lost.
  if(res.status===409)return {...details,sessionId,size:file.size,created:new Date().toISOString()};
  if(!res.ok){if(res.status===401){token='';touch()}const error=await res.json().catch(()=>({}));throw new APIError(error.error||'The upload could not be completed. Please try again.',res.status)}
  return res.json();
 },
 async me(){if(idleSignedOut){idleSignedOut=false;throw new Error(IDLE_MESSAGE)}if(!token)return null;return authCall('/me')},
 async login(data:unknown){idleSignedOut=false;const result=await authCall('/auth/tokens','POST',data);token=result.token;touch();return authCall('/me')},
 async logout(){const had=token;if(had)await authCall('/auth/tokens/current','DELETE').catch(()=>undefined);token='';idleSignedOut=false;touch()},
 activate:(data:unknown)=>authCall('/auth/activations','POST',data),
 members:()=>authCall('/members'),
 // Board access requests (spec 007 US8): anyone may ask; only the super admin decides.
 requestAccess:(data:unknown)=>authCall('/members/requests','POST',data),
 accessRequests:()=>authCall('/members/requests'),
 decideRequest:(id:string,status:'approved'|'declined')=>authCall('/members/requests/'+encodeURIComponent(id),'PATCH',{status}),
 visitSummaries:(days=30)=>authCall('/visit-summaries?days='+encodeURIComponent(String(days))),
 securityEvents:(limit=100)=>authCall('/security-events?limit='+encodeURIComponent(String(limit))),
 invite:(data:unknown)=>authCall('/members/invitations','POST',data),
 // Moderation (spec 008), super admin only.
 moderationItems:()=>authCall('/moderation/items'),
 moderationActions:(limit=200)=>authCall('/moderation/actions?limit='+encodeURIComponent(String(limit))),
 removeContent:(kind:string,id:string,reason:string)=>authCall('/moderation/removals','POST',{kind,id,reason}),
 restoreContent:(kind:string,id:string)=>authCall('/moderation/restorations','POST',{kind,id}),
 editSession:(id:string,patch:Record<string,unknown>)=>authCall('/sessions/'+encodeURIComponent(id),'PATCH',patch),
 // Members are addressed by an opaque id so emails never appear in URLs (spec 007 FR-051).
 revoke:async(emailOrId:string)=>{const list:{id:string;email:string}[]=await authCall('/members');const m=list.find(x=>x.id===emailOrId||x.email===emailOrId.trim().toLowerCase());if(!m)throw new Error('That board member was not found.');return authCall('/members/'+encodeURIComponent(m.id),'DELETE')}
};
