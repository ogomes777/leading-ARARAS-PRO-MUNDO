// The demo never opens a network listener or connects to a live database.
export default async function preview(req,res){
  if(process.env.VERCEL!=='1'||process.env.VERCEL_ENV!=='preview'||
    !process.env.VERCEL_URL||req.headers.host!==process.env.VERCEL_URL){
    res.statusCode=404;
    return res.end();
  }
  const url=new URL(req.url,'https://'+req.headers.host);
  if(url.pathname==='/api/preview'){
    const path=url.searchParams.get('demoPath');
    if(!path||!/^[-a-z0-9./]+$/.test(path)||path.includes('..')){
      res.statusCode=404;
      return res.end();
    }
    url.pathname='/api/'+path;
    url.searchParams.delete('demoPath');
    req.url=url.pathname+url.search;
  }
  const {handle}=await import('../operacao/server.mjs');
  return handle(req,res);
}
