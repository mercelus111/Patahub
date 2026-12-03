import { supabase } from "./supabase-client.js";
const el = id => document.getElementById(id);
const message = (text,error=false) => { el("adminMessage").textContent=text; el("adminMessage").style.borderColor=error?"#d99":""; };
const esc = value => String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date = value => value?new Date(value).toLocaleString():"—";
const money = (amount,currency) => { try{return new Intl.NumberFormat(undefined,{style:"currency",currency:currency||"KES"}).format(Number(amount||0));}catch{return String(amount||0)+" "+(currency||"");} };
function table(target,headers,rows){
 const host=el(target);
 if(!rows.length){host.className="empty";host.textContent="No records to display yet.";return;}
 host.className="";host.style.overflowX="auto";
 host.innerHTML='<table style="width:100%;border-collapse:collapse;text-align:left;font-size:13px"><thead><tr>'+headers.map(h=>'<th style="padding:11px;border-bottom:1px solid var(--line);color:var(--muted)">'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td style="padding:12px 11px;border-bottom:1px solid var(--line)">'+(v&&typeof v==="object"&&v.html?v.html:esc(v))+'</td>').join("")+'</tr>').join("")+'</tbody></table>';
}
const action=(label,name,id,secondary=false)=>({html:'<button class="btn '+(secondary?'secondary':'')+'" data-action="'+name+'" data-id="'+esc(id)+'">'+label+'</button>'});
async function start(){
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user){location.replace("login.html");return;}
 const {data:membership,error:membershipError}=await supabase.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
 if(membershipError||!membership){message("This account is not authorized for the administrator portal. Sign in with the designated owner account or contact the platform owner.",true);el("adminWelcome").textContent=user.email||"Signed-in account";return;}
 el("adminWelcome").textContent="Signed in as "+(user.email||"authorized administrator");
 const queries=await Promise.all([
  supabase.from("profiles").select("id,full_name,username,country,preferred_currency,created_at").order("created_at",{ascending:false}).limit(100),
  supabase.from("wallets").select("user_id,currency,available_balance,pending_balance,reserved_balance").limit(500),
  supabase.from("deposit_requests").select("id,user_id,amount,currency,payment_method,payment_reference,status,created_at").order("created_at",{ascending:false}).limit(8),
  supabase.from("withdrawal_requests").select("id,user_id,amount,currency,payout_method,payout_destination,status,created_at").order("created_at",{ascending:false}).limit(8),
  supabase.from("service_orders").select("id,user_id,service_type,status,amount,currency,created_at").order("created_at",{ascending:false}).limit(8),
  supabase.from("transactions").select("user_id,type,amount,currency,status,created_at").order("created_at",{ascending:false}).limit(8),
  supabase.from("deposit_requests").select("id",{count:"exact",head:true}).eq("status","pending"),
  supabase.from("withdrawal_requests").select("id",{count:"exact",head:true}).eq("status","pending"),
  supabase.from("profiles").select("id",{count:"exact",head:true}),
  supabase.from("referral_commissions").select("id,referrer_id,referred_user_id,amount,currency,status,created_at").order("created_at",{ascending:false}).limit(12),
  supabase.from("notifications").select("id,user_id,type,title,message,read_at,created_at").order("created_at",{ascending:false}).limit(12)
 ]);
 const failed=queries.find(r=>r.error);if(failed){message("Some administrator data could not be loaded: "+failed.error.message,true);return;}
 el("statUsers").textContent=String(queries[8].count||0);
 el("statWallets").textContent=String(queries[1].data.length);
 el("statPending").textContent=String((queries[6].count||0)+(queries[7].count||0));
 const names=new Map(queries[0].data.map(p=>[p.id,p.full_name||p.username||p.id.slice(0,8)]));
 const memberName=id=>names.get(id)||String(id||"").slice(0,8);
 const renderMembers=()=>{const term=(el("memberSearch").value||"").trim().toLowerCase();const matches=queries[0].data.filter(p=>[p.full_name,p.username,p.country,p.preferred_currency].some(v=>String(v||"").toLowerCase().includes(term)));table("usersTable",["Member","Country","Currency","Joined"],matches.map(p=>[p.full_name||p.username||p.id,p.country||"—",p.preferred_currency||"KES",date(p.created_at)]));};
 renderMembers();el("memberSearch").addEventListener("input",renderMembers);
 table("depositsTable",["Member ID","Amount","Method","Reference","Status","Requested","Review"],queries[2].data.map(x=>[memberName(x.user_id),money(x.amount,x.currency),x.payment_method,x.payment_reference||"—",x.status,date(x.created_at),x.status==="pending"?{html:action("Confirm","deposit-confirm",x.id).html+" "+action("Fail","deposit-fail",x.id,true).html}:"—"]));
 table("withdrawalsTable",["Member ID","Amount","Method","Destination","Status","Requested","Review"],queries[3].data.map(x=>[memberName(x.user_id),money(x.amount,x.currency),x.payout_method,x.payout_destination,x.status,date(x.created_at),x.status==="pending"?{html:action("Approve","withdrawal-approve",x.id).html+" "+action("Reject","withdrawal-reject",x.id,true).html}:x.status==="approved"?{html:action("Mark paid","withdrawal-paid",x.id).html+" "+action("Reject","withdrawal-reject",x.id,true).html}:"—"]));
 table("ordersTable",["Member ID","Service","Amount","Status","Created","Update"],queries[4].data.map(x=>[memberName(x.user_id),x.service_type,x.amount==null?"—":money(x.amount,x.currency),x.status,date(x.created_at),x.status==="pending"?action("Start","order-progress",x.id):x.status==="in_progress"?action("Complete","order-complete",x.id):"—"]));
 table("transactionsTable",["Member ID","Type","Amount","Status","Created"],queries[5].data.map(x=>[memberName(x.user_id),x.type,money(x.amount,x.currency),x.status,date(x.created_at)]));
 const commissionRows=queries[9].data||[];const commissionCounts=commissionRows.reduce((a,x)=>(a[x.status]=(a[x.status]||0)+1,a),{});
 el("commissionSummary").textContent=commissionRows.length+" recent · "+Object.entries(commissionCounts).map(([k,v])=>k+": "+v).join(" · ");
 table("commissionsTable",["Referrer","Referred member","Commission","Status","Created"],commissionRows.map(x=>[memberName(x.referrer_id),memberName(x.referred_user_id),money(x.amount,x.currency),x.status,date(x.created_at)]));
 const noticeRows=queries[10].data||[];const unread=noticeRows.filter(x=>!x.read_at).length;
 el("notificationSummary").textContent=unread+" unread in latest "+noticeRows.length;
 table("notificationsTable",["Member","Type","Title","Message","Read","Created"],noticeRows.map(x=>[memberName(x.user_id),x.type,x.title,x.message,x.read_at?"Yes":"Unread",date(x.created_at)]));
 el("adminContent").hidden=false;
 message("Administrator data loaded. Confirm deposits only after verifying receipt; approve withdrawals to reserve funds, and mark them paid only after sending the payout.");
}
el("adminContent").addEventListener("click",async event=>{
 const button=event.target.closest("button[data-action]");if(!button)return;
 const id=button.dataset.id,actionName=button.dataset.action;
 const messages={"deposit-confirm":"Only confirm after independently verifying that the funds were received.","withdrawal-approve":"This reserves the requested amount from the member's available wallet balance.","withdrawal-paid":"Only mark paid after you have actually sent the payout.","order-progress":"Start this service order?"};
 if(!window.confirm(messages[actionName]||"Confirm this administrator action?"))return;
 const calls={
  "deposit-confirm":["admin_review_deposit",{p_request_id:id,p_outcome:"confirmed"}],
  "withdrawal-approve":["admin_review_withdrawal",{p_request_id:id,p_outcome:"approved"}],
  "withdrawal-paid":["admin_review_withdrawal",{p_request_id:id,p_outcome:"paid"}],
  "withdrawal-reject":["admin_review_withdrawal",{p_request_id:id,p_outcome:"rejected"}],
  "deposit-fail":["admin_review_deposit",{p_request_id:id,p_outcome:"failed"}],
  "order-progress":["admin_update_service_order",{p_order_id:id,p_status:"in_progress"}],
  "order-complete":["admin_update_service_order",{p_order_id:id,p_status:"completed"}]
 };
 const [fn,args]=calls[actionName]||[];if(!fn)return;button.disabled=true;
 const {error}=await supabase.rpc(fn,args);
 if(error){message("Action failed: "+error.message,true);button.disabled=false;return;}
 message("Update saved. Refreshing administrator records…");location.reload();
});
el("adminSignOut").addEventListener("click",async()=>{await supabase.auth.signOut();location.replace("login.html");});
start().catch(error=>message("Unable to load the administrator portal: "+error.message,true));
