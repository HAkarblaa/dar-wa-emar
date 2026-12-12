function createDarClient(origin) {
  const key = 'dar-independent-session-v1';
  let token = localStorage.getItem(key);
  const listeners = new Set();
  async function send(path, input = {}, type = 'application/json') {
    try {
      const response = await fetch(new URL(path, origin), {
        method:'POST', cache:'no-store',
        headers:{'Content-Type':type,...(token ? {Authorization:'Bearer ' + token} : {})},
        body:type === 'application/json' ? JSON.stringify(input) : input,
      });
      const data = await response.json();
      return response.ok ? {data,error:null} : {data:null,error:{message:data.error}};
    } catch (error) { return {data:null,error}; }
  }
  function store(value) {
    token = value;
    if (token) localStorage.setItem(key, token);
    else localStorage.removeItem(key);
  }
  function notify(event, session) {
    for (const listener of listeners) listener(event, session);
  }
  async function getSession() {
    if (!token) return {data:{session:null},error:null};
    const result = await send('/api/session');
    if (result.data?.session === null) store(null);
    return result;
  }
  async function setSession(session) {
    store(session.access_token);
    const result = session.user ? {data:{session},error:null} : await getSession();
    if (result.data?.session) notify('SIGNED_IN',result.data.session);
    return result;
  }
  class Query {
    constructor(table) { this.table = table; this.input = {filters:[],order:[]}; }
    select(value) { this.input.fields = value; return this; }
    order(name,{ascending=true}={}) { this.input.order.push([name,ascending]); return this; }
    limit(value) { this.input.limit = value; return this; }
    range(from,to) { this.input.offset = from; this.input.limit = to-from+1; return this; }
    eq(name,value) { this.input.filters.push([name,'eq',value]); return this; }
    lt(name,value) { this.input.filters.push([name,'lt',value]); return this; }
    maybeSingle() { this.input.single = true; return this; }
    insert(values) { this.input.op = 'insert'; this.input.values = values; return this; }
    then(resolve,reject) { return send('/api/data/' + this.table, this.input).then(resolve,reject); }
  }
  return {
    account:input=>send('/api/account',input),
    resetPassword:input=>send('/api/admin/reset',input),
    from:name=>new Query(name),
    rpc:(name,input)=>send('/api/rpc/' + name,input),
    auth:{
      getSession,setSession,
      onAuthStateChange(listener) {
        listeners.add(listener);
        void getSession().then(result=>listener('INITIAL_SESSION',result.data?.session ?? null));
      },
      async signInWithPassword({email,password}) {
        const result = await send('/api/account',{identifier:email,password});
        return result.error ? result : setSession(result.data);
      },
      async signOut() {
        const result = await send('/api/logout');
        if (!result.error) { store(null); notify('SIGNED_OUT',null); }
        return result;
      },
      async updateUser() { return {data:null,error:{message:'راجع الإدارة لتغيير بيانات الاتصال أو كلمة المرور.'}}; },
    },
    storage:{from:()=>({
      async createSignedUrl(path) {
        const result = await send('/api/media/url',{path});
        if (result.data) result.data.signedUrl = new URL(result.data.signedUrl,origin).href;
        return result;
      },
      upload:(path,blob)=>send('/api/media/upload?path=' + encodeURIComponent(path),blob,'image/jpeg'),
    })},
  };
}
