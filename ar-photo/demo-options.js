export function resolveDemo(config,search=''){
 const query=new URLSearchParams(search),legacy=query.get('ar')==='native',model=query.get('model')==='original'?'original':'compact';
 const selected=config.variants?.[model]||{};return {legacy,model,options:{...config,...selected}};
}
export function demoURL(href,key,value){const url=new URL(href);url.searchParams.set(key,value);if(key==='ar')url.searchParams.set('capture','ar');return url.href}
