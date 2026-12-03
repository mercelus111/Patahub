import { supabase } from "./supabase-client.js";

const el = (id) => document.getElementById(id);
const message = (text, error = false) => {
  el("adminMessage").textContent = text;
  el("adminMessage").style.borderColor = error ? "#d99" : "";
};
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date = value => value ? new Date(value).toLocaleString() : "—";
const money = (amount, currency) => {
  try { return new Intl.NumberFormat(undefined,{style:"currency",currency:currency||"KES"}).format(Number(amount||0)); }
  catch { return String(amount||0)+" "+(currency||""); }
};
function table(target, headers, rows) {
  const host = el(target);
  if (!rows.length) { host.className="empty"; host.textContent="No records to display yet."; return; }
  host.className="";
  host.style.overflowX="auto";
  host.innerHTML = '<table style="width:100%;border-collapse:collapse;text-align:left;font-size:13px"><thead><tr>'+headers.map(h=>'<th style="padding:11px;border-bottom:1px solid var(--line);color:var(--muted)">'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td style="padding:12px 11px;border-bottom:1px solid var(--line)">'+esc(v)+'</td>').join("")+'</tr>').join("")+'</tbody></table>';
}
async function start() {
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError || !user){location.replace("login.html");return;}
  const {data:membership,error:membershipError}=await supabase.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
  if(membershipError || !membership){
    message("This account is not authorized for the administrator portal. Sign in with the designated owner account or contact the platform owner.",true);
    el("adminWelcome").textContent=user.email||"Signed-in account";
    return;
  }
  el("adminWelcome").textContent="Signed in as "+(user.email||"authorized administrator");
  const queries = await Promise.all([
    supabase.from("profiles").select("id,full_name,username,country,preferred_currency,created_at").order("created_at",{ascending:false}).limit(8),
    supabase.from("wallets").select("user_id,currency,available_balance,pending_balance").limit(500),
    supabase.from("deposit_requests").select("user_id,amount,currency,payment_method,payment_reference,status,created_at").order("created_at",{ascending:false}).limit(8),
    supabase.from("withdrawal_requests").select("user_id,amount,currency,payout_method,payout_destination,status,created_at").order("created_at",{ascending:false}).limit(8),
    supabase.from("service_orders").select("user_id,service_type,status,amount,currency,created_at").order("created_at",{ascending:false}).limit(8),
    supabase.from("transactions").select("user_id,type,amount,currency,status,created_at").order("created_at",{ascending:false}).limit(8),
    supabase.from("deposit_requests").select("id",{count:"exact",head:true}).eq("status","pending"),
    supabase.from("withdrawal_requests").select("id",{count:"exact",head:true}).eq("status","pending")
  ]);
  const failed=queries.find(r=>r.error);
  if(failed){message("Some administrator data could not be loaded: "+failed.error.message,true);return;}
  el("statUsers").textContent=String(queries[0].data.length===8?"8+":queries[0].data.length);
  el("statWallets").textContent=String(queries[1].data.length);
  el("statPending").textContent=String((queries[6].count||0)+(queries[7].count||0));
  const names=new Map(queries[0].data.map(p=>[p.id,p.full_name||p.username||p.id.slice(0,8)]));
  const memberName=id=>names.get(id)||String(id||"").slice(0,8);
  table("usersTable",["Member","Country","Currency","Joined"],queries[0].data.map(p=>[p.full_name||p.username||p.id,p.country||"—",p.preferred_currency||"KES",date(p.created_at)]));
  table("depositsTable",["Member ID","Amount","Method","Reference","Status","Requested"],queries[2].data.map(x=>[memberName(x.user_id),money(x.amount,x.currency),x.payment_method,x.payment_reference||"—",x.status,date(x.created_at)]));
  table("withdrawalsTable",["Member ID","Amount","Method","Destination","Status","Requested"],queries[3].data.map(x=>[memberName(x.user_id),money(x.amount,x.currency),x.payout_method,x.payout_destination,x.status,date(x.created_at)]));
  table("ordersTable",["Member ID","Service","Amount","Status","Created"],queries[4].data.map(x=>[memberName(x.user_id),x.service_type,x.amount==null?"—":money(x.amount,x.currency),x.status,date(x.created_at)]));
  table("transactionsTable",["Member ID","Type","Amount","Status","Created"],queries[5].data.map(x=>[memberName(x.user_id),x.type,money(x.amount,x.currency),x.status,date(x.created_at)]));
  el("adminContent").hidden=false;
  message("Secure read-only overview loaded. Approval and payout actions are intentionally not enabled until the owner configures payment verification and approval rules.");
}
el("adminSignOut").addEventListener("click",async()=>{await supabase.auth.signOut();location.replace("login.html");});
start().catch(error=>message("Unable to load the administrator portal: "+error.message,true));
