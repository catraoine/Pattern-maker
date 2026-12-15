// layer-check.js : the shared "what sits on what" check for every drawn scene (Cat, Dec 15: "depth check should be across whole app").
// It works on any page, SVG or HTML. A scene tags each object it places; the check then reads the page as painted and flags:
//   ORDER     an object painted over another that stands in front of it (a table over the couch in front of it, a curtain over the flowers)
//   FLOATING  an object that stands on the floor but whose drawing stops short of its foot
//   FLAT      something that lies flat (rug, pool of light) painted over a thing standing on it
// Tags (attributes on the object's own element, usually its <g>):
//   data-lc-name   what it is, in plain words ("flower table")
//   data-lc-depth  how far forward it stands, any unit, bigger = nearer the viewer (the wall is 0)
//   data-lc-on     what it rests on: floor | wall | ceiling | the data-lc-name of another object (a vase on a table)
//   data-lc-flat   1 if it lies flat on the floor (anything may be painted over it)
//   data-lc-foot   "origin" if the element's own 0,0 is the point where it meets the floor (turns on the floating test)
//   data-lc-ok     names it may overlap, comma separated, for an overlap a person has looked at and accepted (say why in a comment)
//   data-lc-scene  optional group key: only objects in the same scene are compared
// Anything soft that should not count toward an object's outline (glow, shadow) gets data-soft.
// Paint order is the order in the document (data-lc-z overrides it for HTML that uses z-index).
(function(){
  function rectOf(el){var soft=[].slice.call(el.querySelectorAll('[data-soft]')),old=soft.map(function(n){return n.style.display});
    soft.forEach(function(n){n.style.display='none'});var r=el.getBoundingClientRect();soft.forEach(function(n,i){n.style.display=old[i]});return r}
  function footY(el){if(el.getAttribute('data-lc-foot')!=='origin'||!el.getScreenCTM)return null;var m=el.getScreenCTM();return m?m.f:null}
  function scan(root,opt){opt=opt||{};root=root||document;var tol=opt.tol==null?3:opt.tol,minArea=opt.minArea==null?120:opt.minArea,minShare=opt.minShare==null?.03:opt.minShare,floatPx=opt.floatPx==null?14:opt.floatPx;
    var els=[].slice.call(root.querySelectorAll('[data-lc-name]')),A=[],W=[];
    els.forEach(function(el,i){var r=rectOf(el),a=Math.max(0,r.width)*Math.max(0,r.height);if(!a)return;
      A.push({el:el,i:i,name:el.getAttribute('data-lc-name'),depth:+el.getAttribute('data-lc-depth')||0,on:el.getAttribute('data-lc-on')||'floor',flat:el.getAttribute('data-lc-flat')==='1',
        ok:(el.getAttribute('data-lc-ok')||'').split(',').map(function(x){return x.trim()}).filter(Boolean),scene:el.getAttribute('data-lc-scene')||'',z:el.hasAttribute('data-lc-z')?+el.getAttribute('data-lc-z'):null,r:r,area:a,foot:footY(el)})});
    A.sort(function(a,b){if(a.z!=null&&b.z!=null&&a.z!==b.z)return a.z-b.z;return a.i-b.i});
    A.forEach(function(o){if(o.on==='floor'&&!o.flat&&o.foot!=null&&o.foot-o.r.bottom>floatPx)W.push('FLOATING: '+o.name+' stands on the floor but its drawing ends '+Math.round(o.foot-o.r.bottom)+' px above its foot')});
    for(var i=0;i<A.length;i++)for(var j=i+1;j<A.length;j++){var a=A[i],b=A[j];if(a.scene!==b.scene)continue;if(a.el.contains(b.el)||b.el.contains(a.el))continue;
      var ix=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left),iy=Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top);if(ix<=4||iy<=4)continue;
      var ov=ix*iy;if(ov<minArea||ov<Math.min(a.area,b.area)*minShare)continue;
      if(a.ok.indexOf(b.name)>=0||b.ok.indexOf(a.name)>=0||b.on===a.name||a.on===b.name)continue;
      if(b.depth<a.depth-tol&&!a.flat)W.push('ORDER: '+b.name+' (depth '+Math.round(b.depth)+', on '+b.on+') is painted over '+a.name+' (depth '+Math.round(a.depth)+'), which stands in front of it');
      else if(b.flat&&!a.flat&&b.depth<=a.depth+tol)W.push('FLAT: '+b.name+' lies flat but is painted over '+a.name)}
    window.LAYER_WARN=W;return W}
  // tag(el,{name,depth,on,flat,foot,ok,scene}) : the one call an engine makes when it places an object
  function tag(el,f){f=f||{};el.setAttribute('data-lc-name',f.name||'thing');el.setAttribute('data-lc-depth',f.depth||0);el.setAttribute('data-lc-on',f.on||'floor');
    if(f.flat)el.setAttribute('data-lc-flat','1');if(f.foot)el.setAttribute('data-lc-foot','origin');if(f.ok&&f.ok.length)el.setAttribute('data-lc-ok',f.ok.join(','));if(f.scene)el.setAttribute('data-lc-scene',f.scene);return el}
  window.LayerCheck={scan:scan,tag:tag};
})();
