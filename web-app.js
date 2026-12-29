const books = [
  { id: 1, title: '高等数学（下册）', course: '高等数学 · 同济第七版', price: 22, original: 48, condition: '九成新', seller: '林同学', school: '华南理工大学', note: '少量重点标记', color: 'cover-green', cover: '高等数学', category: '教材' },
  { id: 2, title: '经济学原理', course: '曼昆 · 第八版', price: 35, original: 69, condition: '近全新', seller: '阿楠', school: '中山大学', note: '无笔记无折痕', color: 'cover-orange', cover: '经济学原理', category: '经管' },
  { id: 3, title: 'Java 编程思想', course: '计算机程序设计基础', price: 28, original: 79, condition: '八成新', seller: 'Kiki', school: '暨南大学', note: '有少量荧光笔', color: 'cover-yellow', cover: 'Java', category: '计算机' },
  { id: 4, title: '大学英语四级真题', course: '2025 备考资料', price: 12, original: 29, condition: '九成新', seller: '周周', school: '华南师范大学', note: '附听力二维码', color: 'cover-blue', cover: 'CET-4', category: '复习资料' }
];
const categories = [
  { name: '教材', count: '1,286 本', symbol: '本' },
  { name: '复习资料', count: '342 份', symbol: '卷' },
  { name: '计算机', count: '217 本', symbol: '码' },
  { name: '经管', count: '188 本', symbol: '账' }
];
let activeCategory = '全部';
let selectedBook = null;
let favoriteIds = new Set();
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function renderCategories() {
  $('#categoryList').innerHTML = categories.map((category) => `
    <button class="category-card" data-category="${category.name}">
      <strong>${category.name}</strong><small>${category.count}</small><span class="symbol">${category.symbol}</span>
    </button>`).join('');
  $$('.category-card').forEach((card) => card.addEventListener('click', () => {
    activeCategory = card.dataset.category;
    $('#searchInput').value = '';
    renderBooks();
    showToast(`已筛选：${activeCategory}`);
  }));
}

function renderBooks() {
  const keyword = $('#searchInput').value.trim().toLowerCase();
  const filtered = books.filter((book) => {
    const matchCategory = activeCategory === '全部' || book.category === activeCategory;
    const matchKeyword = !keyword || [book.title, book.course, book.seller, book.category].some((value) => value.toLowerCase().includes(keyword));
    return matchCategory && matchKeyword;
  });
  $('#bookGrid').innerHTML = filtered.map(bookCard).join('');
  $('#emptyState').hidden = filtered.length > 0;
  $$('.book-card').forEach((card) => card.addEventListener('click', (event) => {
    if (event.target.closest('.favorite-button')) return;
    openDetail(Number(card.dataset.id));
  }));
  $$('.favorite-button').forEach((button) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    const id = Number(button.dataset.id);
    if (favoriteIds.has(id)) { favoriteIds.delete(id); button.textContent = '♡'; showToast('已取消收藏'); }
    else { favoriteIds.add(id); button.textContent = '♥'; showToast('已收藏这本教材'); }
  }));
}

function bookCard(book) {
  return `<article class="book-card" data-id="${book.id}">
    <div class="book-cover ${book.color}"><span class="cover-label">${book.category.toUpperCase()} / 2026</span><strong>${book.cover}</strong><small>${book.condition} · 校内面交</small><button class="favorite-button" data-id="${book.id}">${favoriteIds.has(book.id) ? '♥' : '♡'}</button></div>
    <div class="book-info"><h3>${book.title}</h3><div class="book-meta">${book.course}</div><div class="book-price-row"><div class="book-price">¥${book.price}<small> / 原价 ¥${book.original}</small></div><span class="condition">${book.condition}</span></div></div>
  </article>`;
}

function openDetail(id) {
  selectedBook = books.find((book) => book.id === id);
  const book = selectedBook;
  $('#detailModal').innerHTML = `<button class="modal-close" data-close>×</button>
    <div class="detail-cover ${book.color}"><small>${book.category.toUpperCase()} · CAMPUS EDITION</small><strong>${book.cover}</strong><small>ISBN 978-7-04-0${book.id} · ${book.condition}</small></div>
    <h2>${book.title}</h2><p class="detail-subtitle">${book.course}</p>
    <div class="detail-row"><span class="detail-pill">${book.condition}</span><span class="detail-pill">${book.note}</span><span class="detail-pill">校内面交</span></div>
    <div class="seller-line"><div class="avatar">${book.seller[0]}</div><div><b>${book.seller}</b><br><small>${book.school} · 已认证</small></div><span>★★★★★ 5.0</span></div>
    <div class="cta-row"><button class="secondary-button" id="contactSeller">联系卖家</button><button class="primary-button" id="buyNow">立即购买 · ¥${book.price}</button></div>`;
  showModal('detailModal');
  $('#buyNow').addEventListener('click', () => openCheckout(book));
  $('#contactSeller').addEventListener('click', () => showToast('已向卖家发送咨询，回复会通知你'));
}

function openCheckout(book) {
  $('#checkoutModal').innerHTML = `<button class="modal-close" data-close>×</button><span class="section-kicker">ORDER CONFIRMATION</span><h2>确认订单</h2>
    <div class="order-book"><div class="mini-cover ${book.color}">${book.cover}</div><div><h3>${book.title}</h3><p>${book.condition} · ${book.seller} · 校内面交</p></div><strong>¥${book.price}</strong></div>
    <label class="option-label"><b>取货方式</b><span><input type="radio" checked name="delivery"> 校内面交　⌄</span></label>
    <label class="option-label"><b>取货地点</b><span>东区图书馆门口　›</span></label>
    <label class="option-label"><b>给卖家留言</b><span>可选　›</span></label>
    <div class="pay-summary"><span>应付金额</span><strong>¥${book.price}</strong></div>
    <button class="payment-button" id="payButton">微信支付 ¥${book.price}</button>`;
  showModal('checkoutModal');
  $('#payButton').addEventListener('click', () => processPayment(book));
}

function processPayment(book) {
  const payButton = $('#payButton');
  payButton.disabled = true;
  payButton.textContent = '正在创建支付订单…';
  setTimeout(() => {
    const payment = mockCreatePayment(book);
    if (payment.status === 'SUCCESS') showPaymentSuccess(book, payment.orderNo);
  }, 650);
}

// 生产环境请替换为 wx.request 调用服务端接口，服务端返回 prepay_id 后再调用 wx.requestPayment。
function mockCreatePayment(book) {
  return { status: 'SUCCESS', orderNo: `SJ${Date.now().toString().slice(-8)}`, amount: book.price };
}

function showPaymentSuccess(book, orderNo) {
  $('#checkoutModal').innerHTML = `<div class="success-state"><div class="success-icon">✓</div><span class="section-kicker">PAYMENT COMPLETE</span><h2>支付成功</h2><p>已为你锁定《${book.title}》<br>订单号 ${orderNo}<br>请在取货时与卖家确认书况。</p><button class="payment-button" id="orderDone">查看我的订单</button></div>`;
  $('#orderDone').addEventListener('click', () => { closeModals(); showToast('订单已保存，可在“订单”中查看'); });
}

function showModal(id) {
  $('#modalBackdrop').hidden = false;
  $('#detailModal').hidden = id !== 'detailModal';
  $('#checkoutModal').hidden = id !== 'checkoutModal';
  $$('[data-close]').forEach((button) => button.addEventListener('click', closeModals));
}
function closeModals() { $('#modalBackdrop').hidden = true; $('#detailModal').hidden = true; $('#checkoutModal').hidden = true; }
function showToast(message) { const toast = $('#toast'); toast.textContent = message; toast.classList.add('show'); clearTimeout(window.toastTimer); window.toastTimer = setTimeout(() => toast.classList.remove('show'), 2200); }
function openPublish() { showToast('发布功能即将开放，先准备好教材照片和 ISBN'); }

$('#searchInput').addEventListener('input', () => { activeCategory = '全部'; renderBooks(); });
$('#modalBackdrop').addEventListener('click', closeModals);
$('#allCategoryBtn').addEventListener('click', () => { activeCategory = '全部'; $('#searchInput').value = ''; renderBooks(); showToast('已展示全部教材'); });
$('#viewAllBtn').addEventListener('click', () => { activeCategory = '全部'; $('#searchInput').value = ''; renderBooks(); window.scrollTo({ top: 380, behavior: 'smooth' }); });
$('#publishBtn').addEventListener('click', openPublish); $('#publishEmptyBtn').addEventListener('click', openPublish); $('#sellNav').addEventListener('click', openPublish);
$('#notifyBtn').addEventListener('click', () => showToast('你有 2 条新消息'));
$$('.nav-item[data-tab]').forEach((item) => item.addEventListener('click', () => {
  $$('.nav-item[data-tab]').forEach((nav) => nav.classList.remove('active')); item.classList.add('active');
  if (item.dataset.tab !== 'home') showToast(`${item.querySelector('small').textContent}功能已为你准备`);
}));
document.addEventListener('keydown', (event) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); $('#searchInput').focus(); } if (event.key === 'Escape') closeModals(); });
renderCategories(); renderBooks();
