/* Compatibility surface for the mobile math build without the offline textbook. */
(function (root) {
  'use strict';
  const volume = id => ({id: id || 'main', title: '教材资料', pageCount: 1, columns: 1});
  root.MATH_LITE = true;
  root.MathBook = {
    title: '高考数学', units: [], chapters: [], volume,
    unit: () => null, reading: () => null, pageAsset: () => '',
    pageLabel: (page, id) => (id || 'main') + ' · ' + page,
  };
  root.BookUI = {
    chapter: id => ({id: id || 'sets', title: '数学知识'}), shelf: () => '',
    map: () => '<section class="content-section"><h2>教材资料未包含</h2><p class="muted">这是数学轻量版，保留课程、练习和助教；整套教材原页与排版资源未随应用安装。</p></section>',
    chapterView: () => '', library: () => '', reader: () => '',
    pageLabel: (page, id) => (id || 'main') + ' · ' + page,
  };
  root.BookText = {current: () => null, mount: () => {}, load: async () => null};
  root.BookOffline = {refresh: () => {}, download: () => {}, cancel: () => {}};
  root.TextbookGuide = {render: () => ''};
})(globalThis);
