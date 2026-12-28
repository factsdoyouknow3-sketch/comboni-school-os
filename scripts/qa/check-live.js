JSON.stringify((function(){
  var b=document.querySelector('button');
  var out={btnW: b?Math.round(b.getBoundingClientRect().width):null, rules:[]};
  var sheets=document.styleSheets;
  for(var i=0;i<sheets.length;i++){
    try{
      var rules=sheets[i].cssRules;
      for(var j=0;j<rules.length;j++){
        var t=rules[j].cssText;
        if(t && (t.indexOf('86vw')>-1 || t.indexOf('360px')>-1)){out.rules.push(t.slice(0,130));}
      }
    }catch(e){}
  }
  out.ruleCount=out.rules.length;
  out.rules=out.rules.slice(0,4);
  return out;
})())
