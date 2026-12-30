# 校园书集

校园二手教材交易项目，包含一个可直接导入微信开发者工具的原生小程序版本和一个可预览的 Web 原型。

## 原生小程序版本

仓库根目录已经包含微信小程序入口文件 `app.json`、`app.js`、`app.wxss`、`pages/index/` 和 `sitemap.json`。同时保留了同样内容的 `miniprogram/` 目录，导入微信开发者工具时任选根目录或 `miniprogram/` 均可。

官方开发指南

https://developers.weixin.qq.com/miniprogram/dev/framework/

当前版本包含首页、搜索、分类、教材详情、收藏、订单确认和支付状态页。商品数据写在 `pages/index/index.js` 中，适合先替换成你的接口。

## Web 原型运行

```bash
npm start
```

打开 `http://localhost:5173`。网页入口使用 `web-app.js`，不会和小程序的 `app.js` 冲突。

## 支付接入说明

当前小程序默认开启 `useMockPayment: true`，可以在开发者工具中直接走通订单状态。正式上线前请改为 `false`，并提供服务端接口。

微信登录入口在“我的”标签。当前默认开启 `useMockLogin: true`，会先调用 `wx.login` 再使用演示会话展示登录状态。接入服务端后将其改为 `false`。

建议服务端提供 `POST /api/auth/wechat-login`，小程序会提交 `code` 和可选的 `userInfo`。

```json
{
  "code": "微信临时登录凭证",
  "userInfo": {
    "nickName": "校园同学",
    "avatarUrl": "https://..."
  }
}
```

服务端使用小程序 `appid` 和 `AppSecret` 调用微信登录凭证校验接口，换取 `openid` 和 `session_key`，再签发自己的登录 token。`AppSecret`、`session_key` 和登录 token 不应写入前端代码。接口返回 `token` 和 `user` 即可。

建议服务端提供 `POST /api/orders`，请求体包含 `bookId`、`amount` 和 `delivery`，返回以下结构中的 `payment` 字段。

```json
{
  "orderId": "SJ202601010001",
  "payment": {
    "timeStamp": "...",
    "nonceStr": "...",
    "package": "prepay_id=...",
    "signType": "RSA",
    "paySign": "..."
  }
}
```

服务端需要完成价格和库存校验、微信支付统一下单、签名生成、支付回调验签、订单状态幂等更新和退款处理。API 密钥与商户私钥只能放在服务端，不能写进小程序代码。

## 开发者工具常见提示

如果看到 `appLaunch with non-empty page stack`，通常是模拟器热重载残留页面栈。停止编译后，在开发者工具中选择“工具 → 清除缓存 → 清除文件缓存”和“清除编译缓存”，再点击“重启”或重新编译。编译模式页面请选择 `pages/index/index`。

`WAAutoService.js` preload 和 `DOMNodeRemoved` 属于开发者工具或 Chromium 的兼容性提示，不影响页面运行。页面级 WXSS 不应使用 `page` 标签选择器，本项目已将全局 `page` 样式放在根目录 `app.wxss`。

`sitemap.json` 已包含 `rules` 配置，开发者工具不应再提示 `Missing property "rules"`。如果诊断仍显示旧内容，请保存项目后执行一次“清除编译缓存”再重新编译。

## 微信登录服务端示例

仓库提供了 `server/index.js`，用于接收小程序登录凭证并向微信换取 `openid`。启动前设置服务端环境变量，`AppSecret` 不要放进小程序代码。

PowerShell 示例

```powershell
$env:WX_APPID = "wx28913d7c7bcfc3e7"
$env:WX_APP_SECRET = "你的微信小程序 AppSecret"
npm run server
```

服务端默认监听 `http://localhost:8787`，小程序中的 `apiBaseUrl` 需要改成已备案的 HTTPS 域名。真机调试不能直接把 localhost 当作线上接口地址，域名需要在微信公众平台配置到 request 合法域名。

## 发布教材

点击首页的“发布教材”或底部加号，填写照片、书名、课程版本、分类、成色、价格、取货地点和备注。开发模式默认 `useMockPublish: true`，提交后会立即把新教材插入首页并保存到本地缓存，重启开发者工具仍可看到。接入服务端后改为 `false`，页面会带着登录 token 调用 `POST /api/books`，服务端会校验书名、价格和登录状态，并提供 `GET /api/books` 查询已发布教材。真实上线时还需要把小程序临时图片路径替换为对象存储图片 URL。

## GitHub Actions 构建与 Cloudflare 部署

GitHub Actions 会在分支推送和 Pull Request 时检查 JavaScript、JSON 配置和小程序镜像文件。当前仓库已连接到 Cloudflare Pages 项目 `wechatbooksell`，推送到 `main` 后由 Cloudflare Pages Git 集成自动发布，因此 Actions 不需要 Cloudflare API Token。可以在 GitHub 仓库的 Actions 页面查看校验结果，在 Cloudflare Pages 项目中查看部署结果。

## Cloudflare Pages 后端部署

已新增 Cloudflare Pages Functions 后端结构，API 路由位于 `functions/api/`。项目默认使用内存回退，方便本地预览。生产环境请绑定 Cloudflare D1 保存用户、教材和订单，并绑定 R2 保存教材图片。

先登录 Cloudflare 并创建资源：

```powershell
npx wrangler login
npx wrangler pages project create wechatbooksell
npx wrangler d1 create campus-books
npx wrangler r2 bucket create campus-books-images
```

把 `wrangler.toml.example` 复制成 `wrangler.toml`，将 D1 返回的 `database_id` 填入，并确认 R2 桶名称。然后初始化数据库：

```powershell
npm run d1:init
```

在 Cloudflare Pages 的项目设置中配置以下变量。`WX_APP_SECRET` 和 `WX_PAY_PRIVATE_KEY` 使用 Secrets 保存：

- `WX_APPID=wx28913d7c7bcfc3e7`
- `WX_APP_SECRET`，作为 Cloudflare Secret 保存
- `WX_LOGIN_MOCK=false`
- `DEFAULT_SCHOOL`
- `PUBLIC_API_BASE_URL=https://wechatbooksell.pages.dev`
- `WECHAT_PAY_ENABLED=true`
- `WX_PAY_MCHID`
- `WX_PAY_SERIAL_NO`
- `WX_PAY_NOTIFY_URL`
- `WX_PAY_API_V3_KEY`
- `WX_PAY_PLATFORM_PUBLIC_KEY`
- `BOOKS_BUCKET` 绑定到 R2 桶 `campus-books-images`
- `DB` 绑定到 D1 数据库 `campus-books`

部署：

```powershell
npm run pages:deploy
```

小程序已连接到 `https://wechatbooksell.pages.dev`，并通过 `/api/auth/wechat-login`、`/api/books`、`/api/uploads`、`/api/orders` 调用服务端。请求 `/api/health` 可查看 `database`、`imageStorage`、`wechatLogin`、`wechatPay` 的配置状态。需要在微信公众平台将此域名加入 `request 合法域名`、`uploadFile 合法域名` 和 `downloadFile 合法域名`。上传图片调用 `/api/uploads` 并存入 R2，教材数据由 `GET /api/books` 和 `POST /api/books` 读写。

支付接口已经接入微信支付 V3 的签名下单流程。正式启用前还需要配置 `WECHAT_PAY_ENABLED=true`、商户号、商户 API 证书序列号、商户私钥和支付回调地址。没有这些配置时，接口会返回明确的配置错误，客户端不会报告虚假的支付成功。