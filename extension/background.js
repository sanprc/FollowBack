// Al tocar el botón de FollowBack: abre el panel sobre Instagram.
// Si la pestaña no es Instagram, abre Instagram primero.
chrome.action.onClicked.addListener(async (tab) => {
  const isIG = tab.url && /^https:\/\/www\.instagram\.com\//.test(tab.url);
  if (!isIG) {
    const t = await chrome.tabs.create({ url: 'https://www.instagram.com/' });
    const listener = (id, info) => {
      if (id === t.id && info.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['panel.js'] });
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
    return;
  }
  chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['panel.js'] });
});
