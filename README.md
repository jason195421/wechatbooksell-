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
