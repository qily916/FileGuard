"use strict";
const test=require("node:test"), assert=require("node:assert/strict"), fg=require("./core.js");
const make=(name,content,path="")=>{const f=new File([content],name);Object.defineProperty(f,"webkitRelativePath",{value:path});return f;};
test("known SHA-256 vector and verification",async()=>{
  const hash=await fg.hashFile(make("a.txt","abc"));
  assert.equal(hash,"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(fg.verifyDigest(hash,hash.toUpperCase()),true);
  assert.equal(fg.verifyDigest(hash,"0".repeat(64)),false);
  assert.throws(()=>fg.verifyDigest(hash,"bad"));
});
test("added removed modified unchanged, including nested paths",async()=>{
  const before=await fg.createSnapshot([make("a","1","old/a"),make("b","2","old/sub/b"),make("c","3","old/c") ,make("x","x","old/x")]);
  const after=await fg.createSnapshot([make("a","changed","new/a"),make("b","2","new/sub/b"),make("d","4","new/d"),make("x","x","new/x")]);
  assert.deepEqual(fg.compareSnapshots(before,after),{added:["d"],removed:["c"],modified:["a"],unchanged:["sub/b","x"]});
});
test("identical content groups",async()=>{
  const groups=await fg.findDuplicates([make("a","same"),make("b","same"),make("c","different")]);
  assert.equal(groups.length,1);assert.equal(groups[0].files.length,2);
});
test("invalid inputs rejected",async()=>{
  assert.throws(()=>fg.validateSnapshot({}));
  await assert.rejects(fg.createSnapshot([]));await assert.rejects(fg.findDuplicates([make("a","a")]));
  await assert.rejects(fg.hashFile({name:"huge",size:101*1024*1024}));
});
