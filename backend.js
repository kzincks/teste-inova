/* Server-authoritative state. Only the Supabase session is persisted by its SDK. */
(() => {
  const cfg=window.INOVA_CONFIG;
  const client=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
  const state={user:null,users:[],orgs:[],connections:[],diagnostic:null};
  let channel,refreshJob,epoch=0;
  const unwrap=({data,error})=>{if(error)throw error;return data;};
  const clone=v=>structuredClone(v);
  const org=r=>({...r.data,id:r.id,ownerId:r.owner_id,autoriza:r.published,approval:r.approval,status:r.approval==='pending'?'analise':r.approval==='rejected'?'rejeitada':r.published?'aprovada':'privada',motivo:r.review_note,criado:r.created_at,atualizado:r.updated_at});
  function errorMessage(e){
    if(e?.code==='23505')return 'Este cadastro já existe.';
    if(e?.code==='42501')return 'Sua conta não tem permissão para essa ação.';
    if(/Invalid login/i.test(e?.message))return 'E-mail ou senha incorretos.';
    if(/Email not confirmed/i.test(e?.message))return 'O provedor ainda exige confirmação de e-mail. Entre em contato com a administração.';
    if(/already registered/i.test(e?.message))return 'Já existe uma conta com este e-mail.';
    return e?.message||'Não foi possível conectar. Tente novamente.';
  }
  async function refresh(){
    const generation=epoch;
    const current=unwrap(await client.auth.getSession()).session?.user||null;
    const rows=unwrap(await client.from('inova_organizations').select('*').order('created_at',{ascending:false}));
    let users=[],cons=[],diagnostic=null,me=null;
    if(current){
      const results=await Promise.all([
        client.from('inova_profiles').select('*').eq('id',current.id).single(),
        client.from('inova_names').select('id,nome'),
        client.from('inova_admins').select('user_id').eq('user_id',current.id),
        client.from('inova_connections').select('*').order('created_at',{ascending:false}),
        client.from('inova_messages').select('*').order('created_at'),
        client.from('inova_diagnostics').select('data').eq('user_id',current.id).maybeSingle(),
        client.from('inova_organization_private').select('*')
      ]);
      const [profile,names,admins,connections,messages,diag,legal]=results.map(unwrap);
      me={...profile,email:current.email,admin:admins.length>0};
      users=names.filter(p=>p.id!==me.id).concat(me);
      cons=connections.map(c=>({id:c.id,from:c.from_user,to:c.to_user,target:c.target_org,status:c.status,created:c.created_at,messages:messages.filter(m=>m.connection_id===c.id).map(m=>({id:m.id,sender:m.sender_id,text:m.body,created:m.created_at}))}));
      diagnostic=diag?.data||null;
      rows.forEach(r=>{const l=legal.find(x=>x.id===r.id);if(l)r.data={...r.data,razaoSocial:l.razao_social,cnpj:l.cnpj};});
    }
    if(generation!==epoch)return;
    Object.assign(state,{user:me,users,orgs:rows.map(org),connections:cons,diagnostic});
  }
  function subscribe(){
    if(channel)client.removeChannel(channel);
    if(!state.user)return;
    channel=client.channel('inova-'+state.user.id)
      .on('postgres_changes',{event:'*',schema:'public',table:'inova_messages'},scheduleRefresh)
      .on('postgres_changes',{event:'*',schema:'public',table:'inova_connections'},scheduleRefresh)
      .on('postgres_changes',{event:'*',schema:'public',table:'inova_organizations'},scheduleRefresh)
      .subscribe(status=>document.dispatchEvent(new CustomEvent('inova:realtime',{detail:status})));
  }
  function scheduleRefresh(){clearTimeout(refreshJob);refreshJob=setTimeout(async()=>{try{await refresh();document.dispatchEvent(new Event('inova:data'));}catch(e){document.dispatchEvent(new CustomEvent('inova:error',{detail:errorMessage(e)}));}},150);}
  async function authenticate(action,args){epoch++;unwrap(await client.auth[action](args));await refresh();subscribe();}
  const api={client,state,errorMessage,refresh,
    async init(){await refresh();subscribe();client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){epoch++;Object.assign(state,{user:null,users:[],orgs:[],connections:[],diagnostic:null});if(channel)client.removeChannel(channel);document.dispatchEvent(new Event('inova:signedout'));}else if(event==='TOKEN_REFRESHED')scheduleRefresh();});},
    async register({nome,email,password,account_type,employer_id,terms}){await authenticate('signUp',{email,password,options:{data:{nome,account_type,employer_id,terms}}});if(!state.user)throw Error('O cadastro foi recebido, mas o Supabase ainda exige confirmação de e-mail.');},
    async login(email,password){await authenticate('signInWithPassword',{email,password});},
    async logout(){unwrap(await client.auth.signOut());epoch++;Object.assign(state,{user:null,users:[],orgs:[],connections:[],diagnostic:null});if(channel)client.removeChannel(channel);},
    async saveOrg(o){
      const {id,ownerId,approval,status,motivo,criado,atualizado,razaoSocial,cnpj,autoriza,...details}=o;
      unwrap(await client.rpc('inova_save_organization',{org_id:id,details,legal_name:razaoSocial||'',tax_id:cnpj||'',consent:!!autoriza}));await refresh();
    },
    async deleteOrg(id){unwrap(await client.from('inova_organizations').delete().eq('id',id));await refresh();},
    async reviewOrg(id,decision,note=''){unwrap(await client.rpc('inova_review_organization',{org_id:id,decision,note}));await refresh();},
    async saveProfile(p){unwrap(await client.from('inova_profiles').update({nome:p.nome,tel:p.tel||'',cargo:p.cargo||'',terms:p.terms}).eq('id',state.user.id));await refresh();},
    async changePassword(oldPassword,password){unwrap(await client.auth.signInWithPassword({email:state.user.email,password:oldPassword}));unwrap(await client.auth.updateUser({password}));},
    async connect(target){const o=state.orgs.find(o=>o.id===target);if(!o)throw Error('Organização indisponível.');unwrap(await client.from('inova_connections').insert({from_user:state.user.id,to_user:o.ownerId,target_org:target}));await refresh();},
    async answerConnection(id,status){unwrap(await client.from('inova_connections').update({status}).eq('id',id));await refresh();},
    async sendMessage(connection_id,body){unwrap(await client.from('inova_messages').insert({connection_id,sender_id:state.user.id,body}));await refresh();},
    async saveDiagnostic(data){unwrap(await client.from('inova_diagnostics').upsert({user_id:state.user.id,data,updated_at:new Date().toISOString()}));state.diagnostic=data;},
    async acceptTerms(terms){if(state.user)await api.saveProfile({...state.user,terms});},
    async deleteAccount(){unwrap(await client.rpc('inova_delete_account'));await api.logout();},
    users:()=>clone(state.users),orgs:()=>clone(state.orgs),session:()=>state.user?.id||null,
  };
  window.InovaBackend=api;
  window.addEventListener('online',scheduleRefresh);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state.user)scheduleRefresh();});
})();
