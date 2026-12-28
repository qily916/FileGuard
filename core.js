/* FileGuard core: no network access or third-party dependencies. */
(function(root){
  "use strict";
  const MAX_BYTES = 100 * 1024 * 1024;
  const digestPattern = /^[a-f0-9]{64}$/i;
  async function sha256(bytes) {
    if (!globalThis.crypto || !globalThis.crypto.subtle) {
      throw new Error("当前环境不支持 Web Crypto，请使用现代浏览器或 localhost。");
    }
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
  }
  async function hashFile(file) {
    if (!file) throw new Error("请选择文件。");
    if (file.size > MAX_BYTES) throw new Error("文件超过100 MiB限制：" + file.name);
    return sha256(await file.arrayBuffer());
  }
  function verifyDigest(actual, expected) {
    const value = String(expected).trim();
    if (!digestPattern.test(value)) throw new Error("预期摘要必须为64位十六进制字符。");
    return actual.toLowerCase() === value.toLowerCase();
  }
  function relativeName(file) {
    const path = file.webkitRelativePath || file.name;
    const firstSlash = path.indexOf("/");
    return firstSlash >= 0 ? path.slice(firstSlash + 1) : path;
  }
  async function createSnapshot(files, onProgress = () => {}) {
    if (!files.length) throw new Error("请选择至少一个文件。");
    const entries = Object.create(null);
    for (let i=0; i<files.length; i++) {
      const file = files[i], name = relativeName(file);
      if (Object.hasOwn(entries,name)) throw new Error("重复路径：" + name);
      onProgress(i+1,files.length);
      entries[name] = {sha256: await hashFile(file), size: file.size};
    }
    return {format:"fileguard-snapshot-v1",algorithm:"SHA-256",created:new Date().toISOString(),files:entries};
  }
  function validateSnapshot(data) {
    if (!data || data.format !== "fileguard-snapshot-v1" || data.algorithm !== "SHA-256" ||
        !data.files || typeof data.files !== "object" || Array.isArray(data.files)) {
      throw new Error("不是有效的 FileGuard 基准清单。");
    }
    for (const [path,entry] of Object.entries(data.files)) {
      if (!path || !entry || typeof entry.sha256 !== "string" || !digestPattern.test(entry.sha256) ||
          !Number.isSafeInteger(entry.size) || entry.size < 0) throw new Error("清单记录无效：" + path);
    }
    return data;
  }
  function compareSnapshots(previous,current) {
    const oldFiles = validateSnapshot(previous).files;
    const newFiles = validateSnapshot(current).files;
    const result = {added:[],removed:[],modified:[],unchanged:[]};
    for (const path of Object.keys(newFiles).sort()) {
      if (!Object.hasOwn(oldFiles,path)) result.added.push(path);
      else if (oldFiles[path].sha256.toLowerCase() !== newFiles[path].sha256.toLowerCase() ||
          oldFiles[path].size !== newFiles[path].size) result.modified.push(path);
      else result.unchanged.push(path);
    }
    for (const path of Object.keys(oldFiles).sort()) {
      if (!Object.hasOwn(newFiles,path)) result.removed.push(path);
    }
    return result;
  }
  async function findDuplicates(files,onProgress=()=>{}) {
    if (files.length < 2) throw new Error("请至少选择两个文件。");
    const groups = new Map();
    for (let i=0; i<files.length; i++) {
      const file=files[i];
      onProgress(i+1,files.length);
      const digest=await hashFile(file);
      const key=file.size + ":" + digest;
      if (!groups.has(key)) groups.set(key,{sha256:digest,size:file.size,files:[]});
      groups.get(key).files.push({name:file.webkitRelativePath || file.name,index:i+1});
    }
    return Array.from(groups.values()).filter(group=>group.files.length>1);
  }
  const api={sha256,hashFile,verifyDigest,createSnapshot,validateSnapshot,compareSnapshots,findDuplicates};
  if (typeof module !== "undefined" && module.exports) module.exports=api;
  else root.FileGuard=api;
})(globalThis);
