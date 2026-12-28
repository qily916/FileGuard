"use strict";
const $=id=>document.getElementById(id);
const records=[];
function saveJSON(name,data){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
  const link=document.createElement("a"); link.href=url;link.download=name;
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function record(type,data){records.push({type,time:new Date().toISOString(),data});}
function bind(button,out,work){
  $(button).addEventListener("click",async()=>{
    const buttons=[...document.querySelectorAll("button")];
    buttons.forEach(b=>b.disabled=true);$(out).textContent="处理中…";
    try{await work($(out));}catch(error){$(out).textContent="错误："+error.message;}
    finally{buttons.forEach(b=>b.disabled=false);}
  });
}
bind("hash","hash-result",async out=>{
  const file=$("single").files[0], digest=await FileGuard.hashFile(file);
  const expected=$("expected").value.trim();
  const status=expected?(FileGuard.verifyDigest(digest,expected)?"一致":"不一致"):"未提供预期摘要";
  out.textContent=file.name+"\nSHA-256: "+digest+"\n校验结果："+status;
  record("hash",{name:file.name,sha256:digest,status});
});
async function snapshot(out){
  return FileGuard.createSnapshot([...$("folder").files],(i,n)=>out.textContent="正在扫描 "+i+" / "+n);
}
bind("snapshot","folder-result",async out=>{
  const data=await snapshot(out);
  saveJSON("fileguard-baseline.json",data);
  out.textContent="基准清单已生成："+Object.keys(data.files).length+" 个文件。";
  record("snapshot",{fileCount:Object.keys(data.files).length});
});
bind("compare","folder-result",async out=>{
  const file=$("baseline").files[0];if(!file)throw new Error("请先加载已有基准清单。");
  if(file.size>10*1024*1024)throw new Error("基准清单超过10 MiB。");
  const baseline=FileGuard.validateSnapshot(JSON.parse(await file.text()));
  const current=await snapshot(out);
  const result=FileGuard.compareSnapshots(baseline,current);
  const labels={added:"新增",removed:"删除",modified:"修改",unchanged:"未变化"};
  out.textContent=Object.entries(result).map(([k,v])=>labels[k]+"："+v.length+(k==="unchanged"?"":v.length?"\n"+v.join("\n"):"")).join("\n\n");
  record("compare",result);
});
bind("duplicates","dup-result",async out=>{
  const groups=await FileGuard.findDuplicates([...$("dups").files],(i,n)=>out.textContent="正在计算 "+i+" / "+n);
  out.textContent=groups.length?groups.map((g,i)=>"重复组 "+(i+1)+" ("+g.size+" 字节)\n"+g.files.map(f=>"#"+f.index+" "+f.name).join("\n")).join("\n\n"):"未发现内容相同的文件。";
  record("duplicates",groups);
});
bind("report","report-result",async out=>{
  if(!records.length)throw new Error("请先执行一次检测。");
  saveJSON("fileguard-report.json",{format:"fileguard-report-v1",records});
  out.textContent="已生成包含 "+records.length+" 条操作记录的报告。";
});
