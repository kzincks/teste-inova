import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {writeFile,unlink} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const url='https://tuicuvlanwzlxqysevny.supabase.co',key='sb_publishable_Ov5yOFaVz4HxOVZpKEQeQQ_yTIadLJ_';
const clients=[];const suffix=Date.now();
const ok=({data,error})=>{if(error)throw error;return data;};
const sql=async query=>{const path='.tools/live-check-sql.json';await writeFile(path,JSON.stringify({query}));const result=JSON.parse(execFileSync(process.execPath,['--use-system-ca','C:/Users/neila/.codex/mcp-bridges/supabase/call.mjs','execute_sql',path],{encoding:'utf8',timeout:95000}));if(result.isError)throw Error(JSON.stringify(result));};
async function account(type,employer){
 const c=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});clients.push(c);
 const email=`inova-qa-${type}-${randomUUID()}@example.com`,password=randomUUID()+'Aa1!';
 const data=ok(await c.auth.signUp({email,password,options:{data:{nome:'Verificação temporária INOVA',account_type:type,employer_id:employer}}}));
 assert(data.session,'Signup must return a session without email confirmation');
 ok(await c.auth.signOut());ok(await c.auth.signInWithPassword({email,password}));
 return {c,id:data.user.id,email,password};
}
let company,kept=false;
try{
 company=await account('company'); const person=await account('person'); const outsider=await account('person');
 const org=randomUUID();ok(await company.c.rpc('inova_save_organization',{org_id:org,details:{nome:'Verificação temporária INOVA',tipo:'empresa',cidade:'Camaçari',desc:'Registro transitório de validação, removido automaticamente.',comp:'Tecnologia',rec:'Pesquisa',dem:'Parcerias',lat:-12.6996,lng:-38.3263},legal_name:'Cadastro temporário',tax_id:'',consent:true}));
 const anonymous=createClient(url,key,{auth:{persistSession:false}});
 assert.equal(ok(await anonymous.from('inova_organizations').select('id').eq('id',org)).length,0,'Pending company must be invisible');
 await sql(`insert into public.inova_admins(user_id) values('${company.id}')`);
 ok(await company.c.rpc('inova_review_organization',{org_id:org,decision:'approved',note:'Validação temporária'}));
 await sql(`delete from public.inova_admins where user_id='${company.id}'`);
 assert.equal(ok(await anonymous.from('inova_organizations').select('id').eq('id',org)).length,1);
 const employee=await account('employee',org);
 assert.equal(ok(await employee.c.from('inova_profiles').select('employer_id').single()).employer_id,org);
 const conn=randomUUID();ok(await person.c.from('inova_connections').insert({id:conn,from_user:person.id,to_user:company.id,target_org:org}));
 assert((await person.c.from('inova_messages').insert({connection_id:conn,sender_id:person.id,body:'premature'})).error);
 ok(await company.c.from('inova_connections').update({status:'aceita'}).eq('id',conn));
 let resolveMessage,rejectMessage;
 const delivered=new Promise((resolve,reject)=>{resolveMessage=resolve;rejectMessage=reject;});
 delivered.catch(()=>{});
 const channel=company.c.channel('qa-'+suffix).on('postgres_changes',{event:'INSERT',schema:'public',table:'inova_messages',filter:`connection_id=eq.${conn}`},payload=>resolveMessage(payload.new));
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Realtime subscription timeout')),25000);channel.subscribe(status=>{if(status==='SUBSCRIBED'){clearTimeout(timer);resolve();}else if(status==='CHANNEL_ERROR'){clearTimeout(timer);reject(Error('Realtime channel error'));}});});
 console.log('Realtime subscribed; sending message.');
 const timeout=setTimeout(()=>rejectMessage(Error('Realtime message delivery timeout')),45000);
 ok(await person.c.from('inova_messages').insert({connection_id:conn,sender_id:person.id,body:'Mensagem de verificação em tempo real'}));
 console.log('Message persisted; waiting for realtime.');
 const message=await delivered;clearTimeout(timeout);assert.equal(message.sender_id,person.id);
 assert.equal(ok(await outsider.c.from('inova_messages').select('id').eq('connection_id',conn)).length,0);
 ok(await company.c.from('inova_profiles').update({nome:'Perfil atualizado',cargo:'Responsável'}).eq('id',company.id));
 assert.equal(ok(await company.c.from('inova_profiles').select('nome').single()).nome,'Perfil atualizado');
 ok(await person.c.from('inova_diagnostics').upsert({user_id:person.id,data:{pct:50,nivel:'Em desenvolvimento'}}));
 await channel.unsubscribe();
 console.log('PASS: signup without email verification; login; company approval; employee linkage; profiles; diagnostics; realtime message delivery; outsider isolation.');
 if(process.argv.includes('--keep-ui-account')){
   ok(await company.c.from('inova_organizations').delete().eq('id',org));
   await writeFile('.tools/ui-account.json',JSON.stringify({email:company.email,password:company.password}));kept=true;
 }
}finally{
 for(const c of clients){await c.removeAllChannels();if(kept&&c===company?.c)continue;const session=ok(await c.auth.getSession()).session;if(session){const r=await c.rpc('inova_delete_account');if(r.error)console.error('Cleanup failed:',session.user.id,r.error.message);else await c.auth.signOut();}}
 await unlink('.tools/live-check-sql.json').catch(()=>{});
}

