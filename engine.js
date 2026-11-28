'use strict';
function calculate(input){
  const s=input.replace(/[\s\u00a0\u202f]/g,"").replace(/,/g,".").replace(/×/g,"*").replace(/[−–]/g,"-").replace(/÷/g,"/");
  let i=0;
  const fail=()=>{throw Error("Некорректное выражение")};
  const match=c=>s.startsWith(c,i)?(i+=c.length,true):false;
  const val=(n,p=false)=>({n,p});
  function atom(){
    if(match("(")){const a=add();if(!match(")"))fail();return a}
    if(match("√")){return val(Math.sqrt(unary().n))}
    const m=s.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
    if(!m)fail();i+=m[0].length;return val(Number(m[0]))
  }
  function postfix(){let a=atom();while(match("%"))a=val(a.n/100,true);return a}
  function power(){let a=postfix();if(match("^"))a=val(a.n**unary().n);return a}
  function unary(){if(match("+"))return unary();if(match("-")){const a=unary();return val(-a.n,a.p)}return power()}
  function mul(){let a=unary();while(i<s.length){if(match("*"))a=val(a.n*unary().n);else if(match("/"))a=val(a.n/unary().n);else if(s[i]==="("||s[i]==="√")a=val(a.n*unary().n);else break}return a}
  function add(){let a=mul();while(i<s.length){let sign;if(match("+"))sign=1;else if(match("-"))sign=-1;else break;const b=mul();a=val(a.n+sign*(b.p?a.n*b.n:b.n))}return a}
  if(!s)return null;
  const a=add();if(i!==s.length||!Number.isFinite(a.n))fail();
  return Number(a.n.toPrecision(15));
}
