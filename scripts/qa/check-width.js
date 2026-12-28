JSON.stringify((function(){
  var b=document.querySelector('button');
  var cs=getComputedStyle(b).width;
  var found=[];
  var sheets=document.styleSheets;
  for(var i=0;i<sheets.length;i++){
    try{
      var rules=sheets[i].cssRules;
      for(var j=0;j<rules.length;j++){
        var t=rules[j].cssText;
        if(t && t.indexOf('64vw')>-1){found.push(t.slice(0,120));}
      }
    }catch(e){}
  }
  return {computed:cs, ruleCount:found.length, matches:found.slice(0,5)};
})())
