'use strict';

(function () {
  const CONTEXT_MENU_ID = 'locked-in-reading';
  const MESSAGE_ACTION = 'startRSVP';
  const CONTEXT_MENU_TITLE = 'Read with Locked In Reading';

  /**
   * Send the selected text to the content script for RSVP display.
   * @param {number} tabId - The tab to send the message to
   * @param {string} text - The selected text to read
   */
  function sendStartMessage(tabId, text) {
    if (!text) {
      return;
    }
    chrome.tabs.sendMessage(tabId, {
      action: MESSAGE_ACTION,
      text: text
    });
  }

  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: CONTEXT_MENU_TITLE,
      contexts: ['selection']
    });
  });

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === CONTEXT_MENU_ID) {
      sendStartMessage(tab.id, info.selectionText);
    }
  });

  chrome.commands.onCommand.addListener((command, tab) => {
    if (command === 'toggle-rsvp') {
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => window.getSelection().toString()
      }, (results) => {
        if (results && results[0] && results[0].result) {
          sendStartMessage(tab.id, results[0].result);
        }
      });
    }
  });
})();
