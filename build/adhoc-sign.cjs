// 没有 Developer ID 证书时用 ad-hoc 签名：Apple 芯片要求必须有签名才能启动；
// 同时 package.json 里 identity 设为 null，避免自动选中钥匙串里的个人证书、把姓名签进公开安装包。
const { execFileSync } = require('node:child_process');
const path = require('node:path');

exports.default = async ({ appOutDir, packager }) => {
  const app = path.join(appOutDir, `${packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
};
