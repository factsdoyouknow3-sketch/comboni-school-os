JSON.stringify((function(){
  var found=[];
  var sheets=document.styleSheets;
  for(var i=0;i<sheets.length;i++){
    try{
      var rules=sheets[i].cssRules;
      for(var j=0;j<rules.length;j++){
        var t=rules[j].cssText;
        if(t && t.indexOf('width:min')>-1){found.push(t.slice(0,140));}
      }
    }catch(e){}
  }
  return {count:found.length, rules:found.slice(0,8)};
})())
