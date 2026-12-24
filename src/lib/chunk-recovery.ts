import { COMPANY_INFO } from "@/data/company-info";
import type { CompanyInfoData } from "@/lib/api";

type Contact = Pick<CompanyInfoData, "hotline" | "hotlineHref" | "zaloHref">;

/**
 * Đoạn mã độc lập với React, CSS và các chunk của Next. Nginx cũng dùng nó
 * khi tab mở từ trước bản vá yêu cầu một chunk đã bị gỡ khỏi máy chủ.
 */
export function buildChunkRecovery(info: Contact, missingScript = false) {
  const phone = /^tel:\+?[\d .()-]+$/i.test(info.hotlineHref);
  const contact = {
    phone: phone ? info.hotlineHref : COMPANY_INFO.hotlineHref,
    text: phone ? info.hotline : COMPANY_INFO.hotline,
    zalo: /^https:\/\/zalo\.me\/[\d+]+\/?$/i.test(info.zaloHref)
      ? info.zaloHref : COMPANY_INFO.zaloHref,
  };
  const data = JSON.stringify(contact).replace(/</g, "\\u003c");
  return String.raw`(function(c,missing){
  if(/^\/(?:admin|payload-admin|api)(?:\/|$)/.test(location.pathname))return;
  if(window.__xgMissingChunk){if(missing)window.__xgMissingChunk();return;}
  var handled=false,failed=false,box,reloadButton;
  function show(){
    if(!window.document||!document.body||!failed||(box&&box.isConnected))return;
    box=document.createElement('section');
    box.id='site-contact-recovery';
    box.setAttribute('role','alertdialog');
    box.setAttribute('aria-modal','true');
    box.setAttribute('aria-labelledby','recovery-title');
    box.style.cssText='position:fixed;inset:0;z-index:2147483647;background:white;color:#172033;display:flex;overflow:auto;padding:24px;box-sizing:border-box;font:16px/1.55 system-ui,sans-serif;text-align:center';
    var panel=document.createElement('div');
    panel.style.cssText='margin:auto;width:100%;max-width:360px';
    box.appendChild(panel);
    function add(tag,text,style){
      var el=document.createElement(tag);
      el.textContent=text;el.style.cssText=style;panel.appendChild(el);return el;
    }
    add('h2','Trang chưa tải được','font:bold 23px/1.3 system-ui;margin:0 0 10px').id='recovery-title';
    add('p','Anh chị vẫn có thể gọi hoặc nhắn Zalo để đặt xe.','margin:0 0 24px;color:#475569');
    var action='display:block;box-sizing:border-box;width:100%;padding:14px 8px;border-radius:12px;border:0;font:600 16px/1.4 system-ui;cursor:pointer;margin:12px 0;text-decoration:none;';
    var call=add('a','Gọi ngay · '+c.text,action+'background:#c91e26;color:white');
    call.href=c.phone;
    var chat=add('a','Nhắn Zalo',action+'background:#075dcc;color:white');
    chat.href=c.zalo;chat.target='_blank';chat.rel='noopener noreferrer';
    reloadButton=add('button','Tải lại trang',action+'background:#f1f5f9;color:#172033');
    document.body.appendChild(box);call.focus({preventScroll:true});
  }
  function fallback(){
    if(failed)return;
    failed=true;
    // Khi hydration bị treo, React có thể giữ sự kiện tại document trước
    // khi nó tới button. Bắt ở window và chỉ xử lý đúng nút tải lại.
    window.addEventListener('click',function(event){
      if(reloadButton&&event.target===reloadButton)location.reload();
    },true);
    // React có thể thay toàn bộ body sau lỗi. Giữ các nút ở ngoài cây React.
    new MutationObserver(show).observe(document,{childList:true,subtree:true});
    show();
  }
  function retry(){
    if(handled)return;
    handled=true;
    // Chỉ lưu đường dẫn, không lưu gclid, token hay nội dung biểu mẫu.
    var key='xg:chunk-retry:'+location.pathname;
    try{
      if(sessionStorage.getItem(key))return fallback();
      sessionStorage.setItem(key,'1');
    }catch(e){
      // Khi Safari chặn storage, chỉ thử nếu phân biệt được lần tải lại.
      var nav=window.performance&&performance.getEntriesByType&&performance.getEntriesByType('navigation')[0];
      if(!nav||nav.type==='reload'||(history.state&&history.state.xgRetried))return fallback();
      try{history.replaceState(Object.assign({},history.state,{xgRetried:true}),'')}catch(e){return fallback()}
    }
    setTimeout(fallback,8000);
    try{location.reload()}catch(e){fallback()}
  }
  window.__xgMissingChunk=retry;
  function localChunk(src){
    try{
      var url=new URL(src,location.href);
      return url.origin===location.origin&&/^\/_next\/static\/chunks\/.+\.js$/.test(url.pathname);
    }catch(e){return false}
  }
  function chunkError(err){
    if(err&&err.name==='ChunkLoadError'&&localChunk(err.request))retry();
  }
  window.addEventListener('error',function(e){
    var el=e.target;
    if(el&&el.tagName==='SCRIPT'&&localChunk(el.src))retry();
    else chunkError(e.error);
  },true);
  window.addEventListener('unhandledrejection',function(e){chunkError(e.reason)});
  // Tình huống Next đã bắt lỗi render trước khi phát sự kiện ra cửa sổ.
  function checkRoot(){
    if(!handled&&document.documentElement&&document.documentElement.id==='__next_error__')fallback();
  }
  new MutationObserver(checkRoot).observe(document.documentElement,{attributes:true,attributeFilter:['id']});
  if(missing)retry();else checkRoot();
})(${data},${missingScript});`;
}
