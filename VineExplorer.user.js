// ==UserScript==
// @name         Amazon Vine Explorer
// @namespace    https://github.com/deburau/AmazonVineExplorer
// @version      0.18.0.4
// @updateURL    https://raw.githubusercontent.com/deburau/AmazonVineExplorer/main/VineExplorer.user.js
// @downloadURL  https://raw.githubusercontent.com/deburau/AmazonVineExplorer/main/VineExplorer.user.js
// @supportURL   https://github.com/deburau/AmazonVineExplorer/issues
// @description  Better View, Search and Explore for Amazon Vine Products - Vine Voices Edition
// @author       MarkusSR1984, Christof121, Olum-hack, Deburau, adripo
// @match        https://www.amazon.com/*
// @match        https://www.amazon.ca/*
// @match        https://www.amazon.co.uk/*
// @match        https://www.amazon.de/*
// @match        https://www.amazon.fr/*
// @match        https://www.amazon.it/*
// @match        https://www.amazon.es/*
// @match        https://www.amazon.co.jp/*
// @license      MIT
// @icon64       https://raw.githubusercontent.com/deburau/AmazonVineExplorer/main/vine_logo.png
// @run-at       document-start
// @noframes     The script must not run in frames (e.g. in the hidden iframe of the background scan)
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.xmlHttpRequest
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @require      globals.js
// @require      i18n.js
// @require      class_db_handler.js
// @require      class_product.js
// @require      vine_fetch.js
// @require      https://raw.githubusercontent.com/eligrey/FileSaver.js/v2.0.4/src/FileSaver.js
// ==/UserScript==

'use strict';

/* exported PAGETYPE, addAVESettingsMenu, addAveSettingsTab, addDBCleaningSymbol, addDBLoadingSymbol,
   addLeftSideButtons, addLoadingSymbol, addStyleToTile, addTileEventhandlers,
   addVerticalButtonsStyle, createVerticalButton, getLeftSideButtonStyle, getVerticalButtonsCss,
   appendInfiniteScrollTiles, aveFixRelativeVineLinks, aveGetVineBaseUrl, aveResolveUrl,
   addProductToKeywordSearch, aveExpandCategoryNames, aveExpandKeywordAbbreviations, aveGetCategoryNames,
   aveIsConditionWord, aveSplitKeywordWords, aveSplitQuotedWords, aveUnquoteKeywordPart, backGroundTileScanner,
   btnEventhandlerClick, checkKeywordsForProduct,
   cleanUpDatabase, getPageCategoryText, hasCategoryCondition, matchCategoryConditions, matchesKeyword,
   matchesKeywordEntry, matchesPriceConditions, parseCategoryCondition, parseGotifyPriorityCondition,
   scanLoop, scanStepBackground,
   colorToHex, completeDelayedInit, componentToHex, createButton, createFavStarElement,
   createFirstSeenElement, createInfiniteScrollSite, createNavButton, createNewSite,
   createProductSite, createSettingsCategoriesElement, createSettingsCategoryRow,
   createSettingsKeywordsTableElement, createSettingsMenuElement, findSettingsCategoryCheckbox,
   getCategoryId, getCategoryTextById, hasSelectedSubCategory, isCategorySelected,
   renderSettingsCategories,
   setCategorySelected, toggleSettingsCategoryChildren, updateSettingsCategoryChildren,
   createShareElement, createTaxInfoElement, createTileFromProduct, createTimeSeenElement,
   currentMainPage, database, desktopNotifikation, detectCurrentPageType, exportDatabase,
   favStarEventhandlerClick, fixProductImageUrl, formatMatchLines, formatTaxPrize, getContrastColor, getFastScanState,
   getFastScanIntervalSeconds, getGotifyPriority, getNewestProductOfDatabase, getPageinationData, getProductDetailsRequestDelay,
   getProductTargetUrl, getRandomizedDelay,
   sendGotifyTestMessage, sendDesktopTestMessage,
   getScanDelay, getTaxPrices,
   getTilesFromURL, getTurboScanCategories, getTurboScanIndex, getTurboScanIntervalSeconds,
   getUrlParameter, getVariationRequestDelay, gotifyNotification, isTurboScanDue,
   getSelectedCategoryPn, getVineCategoryChildren, getVineCategoryParents, parseCategoryNodes,
   parseCategoryTree, parseTurboScanCategory,
   restartBackgroundScan, scanStepTurbo,
   startFastScan,
   handleFastScanFinished, handleInfiniteScroll, importDatabase, init, initBackgroundScan,
   initNavigationButtons,
   loadProductDetails, matchPriceConditions, normalizePriceInput, parseKeywordConfig,
   parsePriceCondition,
   initPagination, initSearchBar, initTileEventHandlers, initTileParsing, injectDarkMode,
   markAllCurrentDatabaseProductsAsSeen, markAllCurrentSiteProductsAsSeen,
   notifyAboutNewProducts, notifyAboutProductDrop, notifyAboutUnseenItems, parseTileData,
   populateSettingsContainer, processNewItems, readFile, reloadPageWithSubpageTarget, requestProductDetails,
   rgbToHex, rgbaToHex, searchKeywordsInProducts, searchProducts, shareEventHandlerClick,
   isCategoryCacheComplete, isCategoryListLoadRunning, loadCategoryListInBackground, removeBackgroundScanScreen,
   shouldStopFastScan, showBackgroundScanScreen, sort_by_key,
   stickElementToTopScrollEVhandler, stopBackgroundScan, stopFastScan,
   stringToRegex, timeAgo, translate, updateBackgroundScanScreenText,
   updateFavoritesBtn, updateSettingsButtonStates, updateTileStyle */
console.log(`Init Vine Voices Explorer ${AVE_VERSION}`);

/**
 * On witch page are we atm ? PAGETYPE
 * @type {PAGETYPE}
 */
let currentMainPage;

// Translation wrapper with a fallback string for early-load timing.
const translate = (category, key, fallback, ...args) => {
    if (typeof t !== 'function') return fallback;
    // The function t() returns the key if the translation does not exist. In
    // that case the fallback of the caller is used, so that a missing
    // translation shows the text of the caller instead of the key.
    if (typeof lookupTranslation === 'function' && lookupTranslation(category, key) === null) {
        console.warn(`translate(): No translation for ${category}.${key}, the fallback is used.`);
        return fallback;
    }
    return t(category, key, ...args);
};

loadSettings();
fastStyleChanges();
aveFixRelativeVineLinks();

let searchInputTimeout;
let backGroundScanTimeout;

let BackGroundScanIsRunning = false;

/**
 * The products that were added to the database and still have to be checked
 * against the keywords of the settings.
 *
 * NOTE: Every product is added to this list only once, when it is added to the
 * database. So every product is checked at most once in its life, and the
 * details (the prices) are therefore requested at most once as well. Without
 * this the search ran over all new entries after every scanned page and asked
 * Amazon for the details of the same products again and again, which blocked the
 * account of the user.
 *
 * @type {Product[]}
 */
const productsToCheckForKeywords = [];

/**
 * The generation of the scan loop. Every start of the loop counts it up, so
 * that a loop that is still waiting stops, when a new loop was started.
 * @type {number}
 */
let ScanLoopGeneration = 0;

/**
 * true, if the waiting time before the next step of the scan has to be skipped.
 * It is set when the scan is restarted by the button in the settings and it is
 * used once by the scan loop.
 * @type {boolean}
 */
let scanStepImmediately = false;

/** The background colour of a button of the settings that is not available. */
const DISABLED_SETTINGS_BUTTON_COLOR = 'rgb(200, 200, 200)';

/**
 * The ids of the products that were checked a second time because their category
 * became known (see addProductToKeywordSearch()).
 * @type {Set<string>}
 */
const categoryCheckedProducts = new Set();

/**
 * The last result of hasCategoryCondition(), so that the keywords do not have to
 * be parsed for every product of a page.
 * @type {{key: string, result: boolean}}
 */
let categoryConditionCache = { key: '', result: false };

/**
 * The function that tells the scan loop that the current step is done. It is
 * set while a step is running, because the steps that load a page are
 * callback based.
 * @type {function|null}
 */
let scanStepDone = null;

/**
 * The pagination data of the last page that was scanned in the background.
 * The iframe with the scanned document is removed after the scan, so the data
 * has to be cached to be able to read it later.
 * @type {object|undefined}
 */
let lastScanPaginationData = undefined;

// Make some things accessable from console.
// NOTE: The object of globals.js is not replaced, otherwise the helpers of globals.js
// (e.g. addBranding) would be lost.
unsafeWindow.ave = Object.assign(unsafeWindow.ave || {}, {
    classes: [DB_HANDLER],
    config: SETTINGS,
    event: ave_eventhandler
});

let database;
// Async bootstrap to avoid blocking document-start and to keep DB init isolated.
(async () => {
    try {
        database = await DB_HANDLER.init(DATABASE_NAME, DATABASE_OBJECT_STORE_NAME, DATABASE_VERSION);

        // Prevent duplicate initialization when multiple DOM targets appear.
        //   NOTE: The check `if (_execLock) return; _execLock = true;` is atomic enough
        //   because JS in the browser is single-threaded. Both observers run sequentially
        //   in the event loop, so a true race condition cannot occur in practice.
        let _execLock = false;
        console.log('Lets Check where we are....');
        if (SITE_IS_VINE) {
            console.log('We are on Amazon Vine'); // We are on the amazon vine site
            if (SETTINGS && SETTINGS.DarkMode) {
                waitForHtmlElement('body', () => {
                    injectDarkMode();
                });
            }

            const urlParams = new URLSearchParams(window.location.search);
            const aveData = urlParams.get('vine-data');
            const aveShareData = localStorage.getItem('ave-share-details');
            if (aveData || aveShareData) {
                let _data;
                try {
                    _data = aveShareData ? JSON.parse(aveShareData) : aveData ? JSON.parse(aveData) : null;
                } catch (error) {
                    console.error('Error parsing JSON:', error);
                    return;
                }
                waitForHtmlElement('body', () => {
                    const aveShareElementTmp = document.createElement('div');
                    aveShareElementTmp.style.display = 'none';
                    aveShareElementTmp.innerHTML = `
                <span class="a-button a-button-primary vvp-details-btn" id="a-autoid-0">
                    <span class="a-button-inner">
                        <input
                            data-asin="${_data.asin}"
                            data-is-parent-asin="${_data.isParentAsin}"
                            data-is-pre-release="${_data.data_is_pre_release ?? false}"
                            data-recommendation-id="${_data.recommendationId}"
                            data-recommendation-type="VENDOR_TARGETED"
                            class="a-button-input" type="submit" aria-labelledby="a-autoid-0-announce">
                        <span class="a-button-text" aria-hidden="true" id="a-autoid-0-announce">${translate('buttons', 'moreDetails', 'Weitere Details')}</span>
                    </span>
                </span>
                `;
                    document.body.appendChild(aveShareElementTmp);
                    // NOTE: The window with the details did not open most of the time in
                    // Brave when the click on the button came too early, so the button
                    // is pressed after a second.
                    setTimeout(() => {
                        aveShareElementTmp.querySelector('input').click();
                        setTimeout(() => {
                            localStorage.removeItem('ave-share-details');
                        }, 200);
                    }, 1000);
                });
            }
            addAveSettingsTab();
            addAVESettingsMenu();
            // Wait until tiles exist before initializing UI and page state.
            waitForHtmlElement('.vvp-details-btn', (elem) => {
                if (!elem) return;

                if (_execLock) return;

                _execLock = true;
                addBranding();
                detectCurrentPageType();
                let _tileCount = 0;
                const _initialWaitForAllTiles = setInterval(() => {
                    const _count = document.getElementsByClassName('vvp-details-btn').length;
                    if (_count > _tileCount) {
                        _tileCount = _count;
                    } else {
                        clearInterval(_initialWaitForAllTiles);
                        init(true);
                    }
                }, 100);
            });
            // Alternate init path for empty pages (no offers).
            // This is the alternative for a page without products. On a page with products
            // this element never appears, so the timeout warning is not wanted here.
            waitForHtmlElement(
                '.vvp-no-offers-msg',
                (elem) => {
                    // Empty Page ?!?!
                    if (!elem) return;

                    if (_execLock) return;

                    _execLock = true;
                    if (SETTINGS.DarkMode) {
                        waitForHtmlElement('body', () => {
                            injectDarkMode();
                        });
                    }
                    addBranding();
                    init(false);
                },
                document,
                10000,
                false
            );
        } else if (SITE_IS_SHOPPING) {
            console.log('We are on Amazon Shopping');
            _execLock = true;
            waitForHtmlElement('body', () => {
                addBranding();
            });
            useEnrollmentData();

            function useEnrollmentData() {
                const urlParams = new URLSearchParams(window.location.search);
                const aveData = urlParams.get('vine-data');
                if (aveData) {
                    let enrollmentData;
                    try {
                        enrollmentData = JSON.parse(decodeURIComponent(aveData));
                    } catch (error) {
                        console.error('Error parsing enrollment data:', error);
                        return;
                    }
                    localStorage.setItem('ave-share-details', JSON.stringify(enrollmentData));
                    window.open(`${window.location.origin}/vine/vine-items`, '_blank');
                }
            }
        }
    } catch (err) {
        console.error(`Something was going wrong while init database :'(`, err);
        return;
    }
})();

unsafeWindow.ave.database = database;

let oldCountOfNewItems = 0;

let showDbUpdateLogoTimeout = null;
let showDbUpdateLogoIcon = null;

// Is set to true if a new product was added to the database. The search for the
// keywords is expensive, so it is only done if a new product was really added and not
// after every update of an existing product.
let newProductWasAdded = false;

ave_eventhandler.on('ave-new-product-added', () => {
    if (SETTINGS.DebugLevel > 1) console.info('EVENT - A new product was added to the database');
    newProductWasAdded = true;
});

ave_eventhandler.on('ave-database-changed', (event) => {
    // The event carries the number of the write operations and the number of the new
    // products of the window it belongs to (see DB_HANDLER.fireDataChangedEvent()).
    if (SETTINGS.DebugLevel > 1) {
        const _writes = event?.detail?.writes ?? '?';
        const _newProducts = event?.detail?.newProducts ?? '?';
        console.info(
            `EVENT - database changed (${_writes} write${_writes === 1 ? '' : 's'}, ${_newProducts} new product${_newProducts === 1 ? '' : 's'})`
        );
    }
    processNewItems();
    updateFavoritesBtn();

    if (showDbUpdateLogoTimeout) clearTimeout(showDbUpdateLogoTimeout);
    if (!showDbUpdateLogoIcon) showDbUpdateLogoIcon = addDBLoadingSymbol();

    showDbUpdateLogoTimeout = setTimeout(() => {
        if (showDbUpdateLogoIcon) showDbUpdateLogoIcon.remove();
        showDbUpdateLogoTimeout = null;
        showDbUpdateLogoIcon = null;
    }, 5000);
});

window.onscroll = () => {
    // ONSCROLL Event handler
    var _top = 5;
    // NOTE: The buttons are stuck to the top in both modes, so that they stay visible
    // while scrolling (see addLeftSideButtons()). In the narrow column the rotated
    // buttons are tall, so not the single buttons are stuck (they would overlap, the
    // distance between them is made for the flat buttons), but the whole column.
    if (SETTINGS.DisableCategories) {
        stickElementToTopScrollEVhandler('ave-left-buttons', `${_top}px`);
    } else {
        stickElementToTopScrollEVhandler('ave-btn-allseen', `${_top}px`);
        _top = _top + 35;

        if (SETTINGS.EnableBtnMarkAllAsSeen) {
            stickElementToTopScrollEVhandler('ave-btn-db-allseen', `${_top}px`);
            _top = _top + 35;
        }

        stickElementToTopScrollEVhandler('ave-btn-backtotop', `${_top}px`);
    }

    if (currentMainPage == PAGETYPE.ALL) handleInfiniteScroll();
};

let blockHandleInfiniteScroll = false;
let infiniteScrollLastPreloadedPage = 1;
let infiniteScrollMaxPreloadPage = 125; // Hardcoded for scrolltest, must later get extracted from Pagination
// NOTE: 'inifiniteScrollBlockAppend' is a known typo for 'infiniteScroll...'. It is
//   consistent across all usages in this file, so renaming it would be purely cosmetic
//   and risks introducing regressions.
let inifiniteScrollBlockAppend = false;
let infiniteScrollTilesBufferArray = [];

/**
 * Adds the styles of the dark mode to the page.
 *
 * The rules are inserted at the beginning of the head, so that the styles of
 * Amazon cannot overwrite them.
 */
function injectDarkMode() {
    const _darkModeIgnoreBackgroundColor = `
    i,
    span.a-declarative *,
    #navbar-main *,
    #ave-btn-allseen *,
    #ave-btn-db-allseen *,
    #ave-btn-backtotop *,
    #ave-branding-text,
    #ave-brandig-text,
    .animated-progress *,
    .a-switch.a-declarative,
    .vvp-reviews-table--actions-col *,
    .a-tab-heading,
    .a-tab-heading a,
    .ave-favorite-star,
    .vvp-item-tile,
    .vvp-item-tile-content,
    .vvp-item-tile-content *,
    .a-popover-lgtbox,
    .a-modal-scroller.a-declarative,
    #ave-btn-all-products *,
    #ave-btn-favorites *,
    #ave-btn-list-new *,
    .ave-settings-label-switch *,
    .a-last *
    `;
    const _darkModeIgnoreColor = `
    span.a-declarative *,
    #navbar-main *,
    #ave-btn-allseen *,
    #ave-btn-db-allseen *,
    #ave-btn-backtotop *,
    #ave-branding-text,
    #ave-brandig-text,
    .a-switch.a-declarative,
    .vvp-reviews-table--actions-col *,
    .vvp-details-btn *,
    .vvp-header-link *,
    .a-link-normal,
    #ave-btn-all-products,
    #ave-btn-all-products *,
    #ave-btn-favorites,
    #ave-btn-favorites *,
    #ave-btn-list-new,
    #ave-btn-list-new *,
    .a-last *
    `;

    const _darkModeIgnoreIcons = `
    #vvp-feedback-star-rating
    `;

    const darkCSS = `
    :root{
      --primary-color: ${SETTINGS.DarkModeColor};
      --secondary-color: ${SETTINGS.DarkModeBackgroundColor};
    }

    .ave-color, .ave-color *:not(${_darkModeIgnoreColor}){
      color: var(--primary-color) !important;
    }
    .ave-background-color, .ave-background-color *:not(${_darkModeIgnoreBackgroundColor}){
      background-color: var(--secondary-color) !important;
    }
    .a-expander-content-fade,
    .a-popover-footer::before,
    .a-popover-wrapper::after
    {
      background: none !important;
    }
    i:not(${_darkModeIgnoreIcons}){
      background-color: transparent !important;
      filter: invert(1) !important;
    }
    `;
    // Create a new style element
    var styleElement = document.createElement('style');
    styleElement.type = 'text/css';

    // The style element holds the CSS variables and the rules of the dark mode
    styleElement.textContent = darkCSS;

    // The style element has to be the first element of the head, so that the
    // rules of Amazon cannot overwrite it
    document.head.insertBefore(styleElement, document.head.firstChild);
    document.body.classList.add('ave-color', 'ave-background-color');
}

/**
 * Append buffered tiles and prefetch additional pages when near the bottom.
 * Guards are used to avoid concurrent fetches and duplicate appends.
 */
function handleInfiniteScroll() {
    if (SETTINGS.DebugLevel > 10) console.log('Called handleInfiniteScroll()');
    if (!inifiniteScrollBlockAppend) {
        inifiniteScrollBlockAppend = true;
        appendInfiniteScrollTiles(() => {
            inifiniteScrollBlockAppend = false;
        });
    }

    if (SETTINGS.EnableInfiniteScrollLiveQuerry) {
        if (blockHandleInfiniteScroll) return;
        blockHandleInfiniteScroll = true;

        const _maxScrollHeight = Math.max(
            document.body.scrollHeight - window.innerHeight,
            document.documentElement.scrollHeight - window.innerHeight
        );

        if (SETTINGS.DebugLevel > 10)
            console.log(
                `handleInfiniteScroll(): _maxScrollHeight: ${_maxScrollHeight} window.scrollY+inner: ${window.scrollY + window.innerHeight}`
            );

        if (_maxScrollHeight > window.scrollY + window.innerHeight * 2) {
            blockHandleInfiniteScroll = false;
            return;
        } else if (infiniteScrollTilesBufferArray.length < 1000 && infiniteScrollLastPreloadedPage < infiniteScrollMaxPreloadPage) {
            const _baseUrl = aveGetVineBaseUrl();
            // NOTE: Without a base URL no page can be loaded, the preloading is skipped.
            if (!_baseUrl) {
                blockHandleInfiniteScroll = false;
                return;
            }
            infiniteScrollLastPreloadedPage++;
            getTilesFromURL(`${_baseUrl}?queue=encore&pn=&cn=&page=${infiniteScrollLastPreloadedPage}`, (tiles) => {
                infiniteScrollTilesBufferArray = infiniteScrollTilesBufferArray.concat(tiles);

                blockHandleInfiniteScroll = false;
                if (infiniteScrollTilesBufferArray.length < 500) handleInfiniteScroll();
            });
        } else {
            blockHandleInfiniteScroll = false;
        }
    }
}

/**
 * Reads a parameter from the query string of the current URL.
 * @param {string} name The name of the parameter
 * @returns {string|null} The value of the parameter, or null if it is not set
 */
function getUrlParameter(name) {
    const _queryString = window.location.search;
    const _urlParams = new URLSearchParams(_queryString);
    return _urlParams.get(name);
}

/**
 * Returns the base URL of the Vine pages for the current page.
 *
 * The base URL is used to load the other pages of a list, e.g. for the infinite
 * scroll and for the background scan. The language segment of the current URL
 * is kept, so that the pages are loaded in the same language as the current one.
 *
 * @returns {string|null} The base URL, or null if the current URL is no Vine URL
 */
function aveGetVineBaseUrl() {
    // NOTE: The dots of the domain are unescaped, they match any character. The
    //   URL structure of the Vine platform is stable, so this is not a problem.
    const _match = /(https?:\/\/(?:www\.)?amazon(?:\.co)?\.[a-z]{2,}\/(?:-\/[^/]+\/)?vine\/vine-items)/i.exec(window.location.href);
    return _match ? _match[1] : null;
}

/**
 * Resolves a (possibly relative) URL against the current page.
 *
 * Amazon uses relative links on the Vine pages, e.g. the "Für Sie empfohlen"
 * button points to "vine-items?queue=potluck". A relative URL is resolved
 * against the DIRECTORY of the current URL. As long as the page was loaded
 * from "https://www.amazon.de/vine/vine-items" the directory is "/vine/" and
 * the link resolves to "https://www.amazon.de/vine/vine-items?queue=potluck".
 * If the page was loaded with a trailing slash
 * ("https://www.amazon.de/vine/vine-items/") the directory is
 * "/vine/vine-items/" and the link resolves to
 * "https://www.amazon.de/vine/vine-items/vine-items?queue=potluck", which is
 * an error page on Amazon.
 *
 * To avoid this, the trailing slash is removed from the path of the base URL
 * before the resolution.
 *
 * @param {string} href The URL to resolve (absolute or relative)
 * @returns {string} The absolute URL
 */
function aveResolveUrl(href) {
    if (!href) return href;
    try {
        // The path of the current page is used without a trailing slash, so that
        // the relative links are resolved against the directory of the page
        // ("/vine/") and not against the page itself ("/vine/vine-items/").
        const _path = window.location.pathname.replace(/\/+$/, '');
        // A path with only one segment (e.g. "/vine") keeps its slash, because
        // otherwise the directory would be the root of the domain.
        const _keepSlash = _path.split('/').filter(Boolean).length <= 1 ? '/' : '';
        const _base = `${window.location.origin}${_path}${_keepSlash}${window.location.search}${window.location.hash}`;
        return new URL(href, _base).href;
    } catch (error) {
        console.error(`aveResolveUrl(): could not resolve the URL "${href}":`, error);
        return href;
    }
}

/**
 * Removes a trailing slash from the URL of the current Vine page.
 *
 * See aveResolveUrl() for the reason. The URL is only changed in the address
 * bar of the browser, the page is not reloaded.
 */
function aveStripTrailingSlashFromUrl() {
    if (!SITE_IS_VINE) return;
    if (!window.location.pathname.endsWith('/')) return;
    const _newUrl = `${window.location.origin}${window.location.pathname.replace(/\/+$/, '')}${window.location.search}${window.location.hash}`;
    try {
        window.history.replaceState(window.history.state, '', _newUrl);
        if (SETTINGS.DebugLevel > 1) console.log(`aveStripTrailingSlashFromUrl(): the URL was changed to ${_newUrl}`);
    } catch (error) {
        console.error('aveStripTrailingSlashFromUrl(): could not change the URL:', error);
    }
}

/**
 * Makes the relative links of the Amazon Vine navigation absolute.
 *
 * Amazon renders the Vine navigation buttons with relative links
 * ("vine-items?queue=potluck"). If the page was loaded with a trailing slash
 * in the URL, the browser resolves them wrongly and the user ends up on
 * ".../vine/vine-items/vine-items?queue=potluck" (an Amazon error page).
 * Making the links absolute removes the dependency on the current URL.
 *
 * The function also removes a trailing slash from the URL itself, because
 * AVE uses relative URLs for its own navigation as well.
 */
function aveFixRelativeVineLinks() {
    if (!SITE_IS_VINE) return;

    aveStripTrailingSlashFromUrl();

    // The selectors of the Amazon links that are relative and would therefore
    // break on a URL with a trailing slash.
    const _selectors = ['#vvp-items-button-container a[href]', '.a-pagination a[href]'];

    const _fixLinks = () => {
        // Amazon can change the URL after the page was loaded (e.g. it adds the
        // queue parameter), so the trailing slash has to be removed again here.
        aveStripTrailingSlashFromUrl();
        for (const _selector of _selectors) {
            const _links = document.querySelectorAll(_selector);
            for (const _link of _links) {
                const _href = _link.getAttribute('href');
                if (!_href) continue;
                const _absolute = aveResolveUrl(_href);
                if (_absolute !== _href) _link.setAttribute('href', _absolute);
            }
        }
    };

    let _observedContainer = null;
    let _observer = null;

    const _observeContainer = (_container) => {
        if (!_container || _container === _observedContainer) return;
        if (_observer) _observer.disconnect();
        _observedContainer = _container;
        _observer = new MutationObserver(() => {
            _fixLinks();
            // Amazon can replace the whole container, then the new one has to be
            // observed instead of the old one.
            const _current = document.getElementById('vvp-items-button-container');
            if (_current && _current !== _observedContainer) {
                _observeContainer(_current);
                _fixLinks();
            }
        });
        _observer.observe(_container, { childList: true, subtree: true });
    };

    waitForHtmlElement(
        '#vvp-items-button-container',
        (elem) => {
            if (!elem) return;
            _fixLinks();
            _observeContainer(elem);
        },
        document,
        10000,
        false
    );
}

/**
 * Detect the current Vine queue based on URL parameters.
 * Sets currentMainPage for downstream navigation logic.
 */
function detectCurrentPageType() {
    // NOTE: The trailing slash is optional, because Amazon redirects to
    // ".../vine/vine-items/" and the relative links of the page are resolved
    // against the directory of the URL (see aveResolveUrl()).
    // The language segment of the URL (e.g. "/-/de/") is ignored, because the
    // browser can put it in front of the path (see aveStripLocalePrefix()).
    const _isVineItemsPage = /^\/vine\/vine-items\/?$/.test(aveStripLocalePrefix(window.location.pathname));
    // NOTE: The query string and the hash have to be empty, because the check is
    // for the plain Vine page without any parameter.
    if (_isVineItemsPage && !window.location.search && !window.location.hash) {
        currentMainPage = PAGETYPE.ORIGINAL_LAST_CHANCE;
    } else if (getUrlParameter('queue') == 'last_chance') {
        currentMainPage = PAGETYPE.ORIGINAL_LAST_CHANCE;
    } else if (getUrlParameter('queue') == 'potluck') {
        currentMainPage = PAGETYPE.OROGINAL_POTLUCK;
    } else if (getUrlParameter('queue') == 'encore') {
        currentMainPage = PAGETYPE.ORIGINAL_SELLER;
    }
}

/**
 * Parse tile metadata and sync with IndexedDB.
 * @param {Element} tile
 * @returns {Promise<Product>}
 */
async function parseTileData(tile) {
    if (SETTINGS.DebugLevel > 12) console.log(`Called parseTileData(`, tile, ')');

    const _id = tile.getAttribute('data-recommendation-id');
    const _ret = await database.getById(_id);

    if (_ret) {
        _ret.gotFromDB = true;
        _ret.ts_lastSeen = unixTimeStamp();
        _ret.notSeenCounter = 0;
        if (SETTINGS.DebugLevel > 14) console.log(`parseTileData(): got DB Entry`);
        await database.update(_ret);
        return _ret;
    }

    // The badges are optional, so a short timeout without a warning is enough
    await waitForHtmlElementPromise('.vvp-item-badges', tile, 3000, false);
    const _isPrerelease = tile.getElementsByClassName('vvp-badge-prerelease').length > 0;
    const _isFeatured = tile.getElementsByClassName('vvp-badge-featured').length > 0;

    await waitForHtmlElementPromise('.vvp-item-tile-content', tile);
    const _div_vpp_item_tile_content = tile.getElementsByClassName('vvp-item-tile-content')[0];

    await waitForHtmlElementPromise('img', _div_vpp_item_tile_content);
    const _div_vpp_item_tile_content_img = _div_vpp_item_tile_content.getElementsByTagName('img')[0];

    await waitForHtmlElementPromise('.vvp-item-product-title-container', _div_vpp_item_tile_content);
    const _div_vvp_item_product_title_container = _div_vpp_item_tile_content.getElementsByClassName('vvp-item-product-title-container')[0];

    var _div_vvp_item_product_title_container_a;
    if (!_isPrerelease) {
        await waitForHtmlElementPromise('a', _div_vvp_item_product_title_container);
        _div_vvp_item_product_title_container_a = _div_vvp_item_product_title_container.getElementsByTagName('a')[0];
    }

    await waitForHtmlElementPromise('.a-button-inner', _div_vpp_item_tile_content);
    const _div_vpp_item_tile_content_button_inner = _div_vpp_item_tile_content.getElementsByClassName('a-button-inner')[0];

    await waitForHtmlElementPromise('input', _div_vpp_item_tile_content_button_inner);
    const _div_vpp_item_tile_content_button_inner_input = _div_vpp_item_tile_content_button_inner.getElementsByTagName('input')[0];

    if (SETTINGS.DebugLevel > 14) console.log(`parseTileData(): wait 6`);

    const _newProduct = new Product(_id);
    _newProduct.data_recommendation_id = _id;
    _newProduct.data_img_url = tile.getAttribute('data-img-url');
    _newProduct.data_img_alt = _div_vpp_item_tile_content_img.getAttribute('alt') || '';
    _newProduct.data_is_featured = _isFeatured;

    if (!_isPrerelease) {
        _newProduct.link = _div_vvp_item_product_title_container_a.getAttribute('href');
    }

    _newProduct.description_full = _div_vvp_item_product_title_container.getElementsByClassName('a-truncate-full')[0].textContent;
    _newProduct.description_short = _div_vvp_item_product_title_container.getElementsByClassName('a-truncate-cut')[0].textContent;

    _newProduct.data_asin = _div_vpp_item_tile_content_button_inner_input.getAttribute('data-asin');
    _newProduct.data_recommendation_type = _div_vpp_item_tile_content_button_inner_input.getAttribute('data-recommendation-type');
    _newProduct.data_asin_is_parent = _div_vpp_item_tile_content_button_inner_input.getAttribute('data-is-parent-asin') == 'true';
    _newProduct.data_is_pre_release = _div_vpp_item_tile_content_button_inner_input.getAttribute('data-is-pre-release') == 'true';

    // If short description is empty, try to fetch it with retries
    if (_newProduct.description_short == '') {
        if (SETTINGS.DebugLevel > 14) console.log(`parseTileData(): we don´t have a short description`);
        let _timeLoopCounter = 0;
        const _maxLoops = Math.round(SETTINGS.FetchRetryMaxTime / SETTINGS.FetchRetryTime);
        const _halfdelay = SETTINGS.FetchRetryTime / 2;

        while (_timeLoopCounter++ < _maxLoops) {
            await new Promise((res) => setTimeout(res, _halfdelay + Math.round(Math.random() * _halfdelay * 2)));
            const _short = _div_vvp_item_product_title_container.getElementsByClassName('a-truncate-cut')[0].textContent;
            if (_short != '') {
                _newProduct.description_short = _short;
                return _newProduct;
            }
        }
        _newProduct.description_short = `${_newProduct.description_full.substr(0, 50)}...`;
        _newProduct.generated_short = true;
        return _newProduct;
    } else {
        if (SETTINGS.DebugLevel > 14) console.log(`parseTileData(): END`);
        return _newProduct;
    }
}

/**
 * Reloads the page and tells it to show the given subpage of AVE.
 *
 * The subpage is passed as a parameter of the URL, because the page has to be
 * reloaded to show the products of the database instead of the ones of Amazon.
 *
 * @param {number} target The subpage (a value of PAGETYPE)
 */
function reloadPageWithSubpageTarget(target) {
    if (window.location.href.includes('?')) {
        window.location.href = window.location.href + `&ave-subpage=${target}`;
    } else {
        window.location.href = window.location.href + `?ave-subpage=${target}`;
    }
}

/**
 * Returns the style of a button on the left side of the page.
 *
 * A button of the normal side bar is wide and shows its text in a line. If the
 * categories are switched off, the products get the space of the side bar, so the
 * buttons stand in a narrow column and are rotated by 90 degrees (see
 * getVerticalButtonsCss()).
 *
 * @param {string} bgColor The background color of the button
 * @param {boolean} vertical true, if the button is rotated
 * @returns {string} The value for the style attribute of the button
 */
function getLeftSideButtonStyle(bgColor, vertical) {
    if (vertical) {
        // NOTE: "width: auto" makes the box as narrow as the rotated text, the small
        // padding keeps a distance to the border of the column (the text stands along
        // the height of the button, so the padding can be small).
        return `width: auto; padding: 8px 4px; background-color: ${bgColor};`;
    }
    return `width: 240px; background-color: ${bgColor};`;
}

/**
 * Returns the CSS of the narrow column of the buttons.
 *
 * The rules are only used if the categories are switched off (see
 * addLeftSideButtons()). The side bar of Amazon keeps the buttons of AVE and hides
 * everything else, so that the products get the space of the categories.
 *
 * @returns {string} The CSS of the column
 */
function getVerticalButtonsCss() {
    return `
    /* The side bar keeps the buttons of AVE, the categories are hidden. It is as
       narrow as the rotated buttons need and it has no padding of its own, so that
       the buttons stand at the left edge of the page. */
    #vvp-browse-nodes-container {
        width: 24px !important;
        min-width: 24px !important;
        max-width: 24px !important;
        padding: 0 !important;
        margin-left: 0 !important;
        box-sizing: border-box !important;
    }
    #vvp-browse-nodes-container > *:not(#ave-left-buttons) {
        display: none !important;
    }
    /* NOTE: The wrapper of the side bar belongs to Amazon (AVE does not use it) and
       it is wider than the side bar itself. It is narrowed as well, so that the
       products get that space too. */
    #vvp-filter-container {
        width: 24px !important;
        min-width: 24px !important;
        max-width: 24px !important;
        padding: 0 !important;
        margin: 0 !important;
        box-sizing: border-box !important;
    }
    /* NOTE: The div carries the class "parent-node" of Amazon, which makes it 240
       pixels wide. Without the width the buttons are centered in that wide box and
       stand far right, so the width is set to the width of the column. */
    #ave-left-buttons {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        /* NOTE: A fixed width (not 100 %) is needed, because the column is stuck to the
           top while scrolling and then its containing block is the window. */
        width: 24px !important;
        min-width: 24px !important;
        max-width: 24px !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 0 !important;
        background: none !important;
    }
    /* NOTE: The buttons of the narrow column are divs with a class of their own (see
       createVerticalButton()). The markup of Amazon (the class "a-button") is not used,
       because its rules (a large line height and a width of its own) made the rotated
       buttons wider than the column. The writing mode is vertical, so the text runs
       along the height of the button and the line height is its width. */
    #ave-left-buttons .ave-vertical-button {
        writing-mode: vertical-rl;
        transform: rotate(180deg);
        white-space: nowrap;
        line-height: 1.1;
        font-size: 12px;
        border-radius: 4px;
        cursor: pointer;
        user-select: none;
        color: #111;
    }
    `;
}

/**
 * Adds the CSS of the narrow column of the buttons to the head of the page.
 *
 * NOTE: The style element is only added once, because the buttons are rebuilt on
 * every page of the scan (see addLeftSideButtons()).
 */
function addVerticalButtonsStyle() {
    if (document.getElementById('ave-vertical-buttons-style')) return;

    const _styleElement = document.createElement('style');
    _styleElement.id = 'ave-vertical-buttons-style';
    _styleElement.type = 'text/css';
    _styleElement.textContent = getVerticalButtonsCss();

    // The style element has to be the first element of the head, so that the rules
    // of Amazon cannot overwrite it.
    document.head.insertBefore(_styleElement, document.head.firstChild);
}

/**
 * Creates a button of the narrow column.
 *
 * NOTE: The buttons of the normal side bar are built with the markup of Amazon (the
 * class "a-button", see createButton()). Its rules (a large line height and its own
 * width) made the rotated buttons wider than the column, so the buttons of the narrow
 * column are simple divs with a class of their own (see getVerticalButtonsCss()).
 *
 * @param {string} text The text of the button
 * @param {string} id The id of the button
 * @param {string} bgColor The background color of the button
 * @param {function} clickHandler The function that is called on a click
 * @returns {Element} The created button
 */
function createVerticalButton(text, id, bgColor, clickHandler) {
    const _button = document.createElement('div');
    _button.setAttribute('id', id);
    _button.setAttribute('class', 'ave-vertical-button');
    _button.setAttribute('style', getLeftSideButtonStyle(bgColor, true));
    _button.textContent = text;

    _button.addEventListener('click', (event) => {
        if (clickHandler) {
            clickHandler(event);
        } else {
            alert(translate('notifications', 'nothingToSee', 'Hier gibt es nix zu sehen.\nZumindest noch nicht :P'));
        }
    });
    return _button;
}

/**
 * Adds the buttons on the left side of the page (mark as seen, mark all as
 * seen and back to top).
 *
 * NOTE: If the categories are switched off, the buttons stay, but they are rotated
 * by 90 degrees and stand in a narrow column (see getVerticalButtonsCss()), so that
 * the products can use the space of the side bar.
 *
 * @param {boolean} forceClean Set to true to remove the existing buttons
 */
function addLeftSideButtons(forceClean) {
    const _nodesContainer = document.getElementById('vvp-browse-nodes-container');
    if (!_nodesContainer) return;

    if (forceClean) _nodesContainer.innerHTML = '';

    const _vertical = Boolean(SETTINGS.DisableCategories);
    if (_vertical) addVerticalButtonsStyle();

    // NOTE: In the narrow column the buttons are built without the markup of Amazon
    // (see createVerticalButton()), in the normal side bar as before.
    const _makeButton = (text, id, bgColor, clickHandler) =>
        _vertical
            ? createVerticalButton(text, id, bgColor, clickHandler)
            : createButton(text, id, getLeftSideButtonStyle(bgColor, false), clickHandler);

    const _div = _nodesContainer.appendChild(document.createElement('div'));
    _div.setAttribute('class', 'parent-node');
    // The id is used by the CSS of the narrow column, it keeps this div and hides
    // the categories of Amazon (see getVerticalButtonsCss()).
    _div.id = 'ave-left-buttons';

    if (!_vertical) _div.appendChild(document.createElement('p')); // A bit of Space above our Buttons

    const _setAllSeenBtn = _makeButton(
        translate('buttons', 'markPageAsSeen', 'Seite als gesehen markieren'),
        'ave-btn-allseen',
        SETTINGS.BtnColorMarkCurrSiteAsSeen,
        () => {
            if (SETTINGS.DebugLevel > 10) console.log('Clicked All Seen Button');
            markAllCurrentSiteProductsAsSeen();
            window.scrollTo(0, 0);
        }
    );
    _div.appendChild(_setAllSeenBtn);

    if (SETTINGS.EnableBtnMarkAllAsSeen) {
        const _setAllSeenDBBtn = _makeButton(
            translate('buttons', 'markAllAsSeen', 'Alle als gesehen markieren'),
            'ave-btn-db-allseen',
            SETTINGS.BtnColorMarkAllAsSeen,
            () => {
                if (SETTINGS.DebugLevel > 10) console.log('Clicked All Seen Button');
                setTimeout(() => {
                    database.getNewEntries().then((prodsArr) => {
                        const _prodsArryLength = prodsArr.length;
                        for (let i = 0; i < _prodsArryLength; i++) {
                            const _currProd = prodsArr[i];
                            if (_currProd.isNew) {
                                _currProd.isNew = 0;
                                database
                                    .update(_currProd)
                                    .then(() => {
                                        // Update the tile on the current page, so that the "new" frame
                                        // disappears right away and not only after a reload of the page.
                                        updateTileStyle(_currProd);
                                    })
                                    .catch((error) => {
                                        console.error(`Could not update the product ${_currProd.id}: ${error}`);
                                    });
                            }
                        }
                    });
                }, 30);
            }
        );
        _div.appendChild(_setAllSeenDBBtn);
    }

    const _backToTopBtn = _makeButton(
        translate('buttons', 'backToTop', 'Zum Seitenanfang'),
        'ave-btn-backtotop',
        SETTINGS.BtnColorBackToTop,
        () => {
            if (SETTINGS.DebugLevel > 10) console.log('Clicked back to Top Button');
            window.scrollTo(0, 0);
        }
    );
    _div.appendChild(_backToTopBtn);
}

/**
 * Marks all products of the current page as seen.
 *
 * @returns {Promise<void>} Resolves when every tile was processed. A tile that
 *                          could not be read or written does not stop the others.
 */
async function markAllCurrentSiteProductsAsSeen() {
    const _tiles = document.getElementsByClassName('vvp-item-tile');
    const _tilesLength = _tiles.length;

    const _workersProms = [];
    for (let i = 0; i < _tilesLength; i++) {
        const _tile = _tiles[i];
        const _id = _tile.getAttribute('data-recommendation-id');
        _workersProms.push(
            (async () => {
                try {
                    const _prod = await database.getById(_id);
                    // The product is not in the database (should not happen normally), so there is
                    // nothing to mark. Without this check the following line would throw an error.
                    if (!_prod) return;
                    _prod.isNew = 0;
                    await database.update(_prod);
                    updateTileStyle(_prod);
                } catch (error) {
                    console.error(`markAllCurrentSiteProductsAsSeen(): could not process the product ${_id}: ${error}`);
                }
            })()
        );
    }
    await Promise.allSettled(_workersProms);
}

/**
 * Marks all products of the database as seen.
 *
 * @returns {Promise<void>} Resolves when every product was processed.
 */
async function markAllCurrentDatabaseProductsAsSeen() {
    if (SETTINGS.DebugLevel > 10) console.log('Called markAllCurrentDatabaseProductsAsSeen()');
    const _prods = await database.getNewEntries();
    const _prodsLength = _prods.length;
    if (SETTINGS.DebugLevel > 10) console.log(`markAllCurrentDatabaseProductsAsSeen() - Got ${_prodsLength} Products with Tag isNew`);

    const _workersProms = [];
    for (let i = 0; i < _prodsLength; i++) {
        const _currProd = _prods[i];
        _currProd.isNew = 0;
        _workersProms.push(
            database
                .update(_currProd)
                .then(() => {
                    if (SETTINGS.DebugLevel > 10) console.log(`markAllCurrentDatabaseProductsAsSeen() - Updated ${_currProd.id}`);
                })
                .catch((error) => {
                    console.error(`markAllCurrentDatabaseProductsAsSeen(): could not update the product ${_currProd.id}: ${error}`);
                })
        );
    }
    await Promise.allSettled(_workersProms);
}

/**
 * Creates a button in the style of the buttons of Amazon.
 *
 * @param {string} text The text of the button
 * @param {string} id The id of the button
 * @param {string} style The inline style of the button
 * @param {function} clickHandler The function that is called on a click
 * @returns {Element} The created button
 */
function createButton(text, id, style, clickHandler) {
    const _btnSpan = document.createElement('span');
    _btnSpan.setAttribute('id', id);
    _btnSpan.setAttribute('class', 'a-button a-button-normal a-button-toggle');
    _btnSpan.setAttribute('aria-checked', 'true');
    _btnSpan.style.marginLeft = '0';
    _btnSpan.style.marginTop = '5px';
    _btnSpan.innerHTML = `
        <span class="a-button-inner" style="${style || ''}">
            <span class="a-button-text">${text}</span>
        </span>
    `;
    _btnSpan.addEventListener('click', (ev) => {
        if (clickHandler) {
            clickHandler(ev);
        } else {
            alert(translate('notifications', 'nothingToSee', 'Hier gibt es nix zu sehen.\nZumindest noch nicht :P'));
        }
    });
    return _btnSpan;
}

/**
 * Creates the tile of a product from the data of the database.
 *
 * @param {Product} product The product of the tile
 * @param {number} btnID The id of the button of the tile
 * @param {function} cb The function that is called with the created tile
 * @returns {Promise<Element>} The created tile
 */
async function createTileFromProduct(product, btnID, cb) {
    if (!product) {
        throw new Error('createTileFromProduct(): no valid product element');
    }
    return new Promise((resolve, _reject) => {
        const _btnAutoID = btnID || Math.round(Math.random() * 10000);

        const _tile = document.createElement('div');
        _tile.setAttribute('class', 'vvp-item-tile');
        _tile.setAttribute('data-recommendation-id', product.data_recommendation_id);
        _tile.setAttribute('data-img-url', fixProductImageUrl(product.data_img_url));
        _tile.setAttribute(
            'style',
            product.notSeenCounter > 0
                ? SETTINGS.CssProductRemovalTag
                : product.isFav
                  ? SETTINGS.CssProductNewTag
                  : product.isNew
                    ? SETTINGS.CssProductNewTag
                    : SETTINGS.CssProductDefault
        );
        const _spanTruncateHtml = `
            <span class="a-truncate" data-a-word-break="normal" data-a-max-rows="2" data-a-overflow-marker="&amp;hellip;" style="line-height: 1.3em !important; max-height: 2.6em;" data-a-recalculate="false" data-a-updated="true">
                <span class="a-truncate-full a-offscreen">${product.description_full}</span>
                <span class="a-truncate-cut" aria-hidden="true" style="height: 2.6em;">${product.description_short}</span>
            </span>
        `;
        const _itemProductTitleContainerHtml = product.link
            ? `
            <a class="a-link-normal" target="_blank" rel="noopener" href="${product.link}">
                ${_spanTruncateHtml}
            </a>
        `
            : _spanTruncateHtml;
        var _itemBadgesHtml = '';
        if (product.data_is_pre_release || product.data_is_featured) {
            _itemBadgesHtml += '<div class="vvp-item-badges" style="margin-top: 20px;">';
            if (product.data_is_pre_release) {
                _itemBadgesHtml += `<span class="vvp-badge-prerelease">${translate('badges', 'preRelease', 'Vorabversion')}</span>`;
            }
            if (product.data_is_featured) {
                _itemBadgesHtml += `<span class="vvp-badge-featured">${translate('badges', 'featured', 'Empfohlen')}</span>`;
            }
            _itemBadgesHtml += '</div>';
        }
        _tile.innerHTML = `
            <div class="vvp-item-tile-content">
                ${_itemBadgesHtml}
                <img alt="${product.data_img_alt}" src="${fixProductImageUrl(product.data_img_url)}">
                <div class="vvp-item-product-title-container">
                    ${_itemProductTitleContainerHtml}
                </div>
                <span class="a-button a-button-primary vvp-details-btn" id="a-autoid-${_btnAutoID}">
                    <span class="a-button-inner">
                        <input data-asin="${product.data_asin}" data-is-parent-asin="${product.data_asin_is_parent}" data-is-pre-release="${product.data_is_pre_release ?? false}" data-recommendation-id="${product.data_recommendation_id}" data-recommendation-type="${product.data_recommendation_type}" class="a-button-input" type="submit" aria-labelledby="a-autoid-${_btnAutoID}-announce">
                        <span class="a-button-text" aria-hidden="true" id="a-autoid-${_btnAutoID}-announce">${translate('buttons', 'moreDetails', 'Weitere Details')}</span>
                    </span>
                </span>
            </div>
        `;
        _tile.prepend(createFavStarElement(product, btnID));
        _tile.prepend(createTimeSeenElement(product, btnID));
        _tile.prepend(createShareElement(product, btnID));
        waitForHtmlElement(
            '.vvp-item-product-title-container',
            (_elem) => {
                if (!_elem) return;

                insertHtmlElementAfter(_elem, createTaxInfoElement(product, btnID));
            },
            _tile
        );
        if (cb) cb(_tile);
        resolve(_tile);
    });
}

/**
 * Creates the star that marks a product as favorite.
 *
 * @param {Product} prod The product of the tile
 * @param {number} index The id of the star
 * @returns {Element} The created star
 */
function createFavStarElement(prod, index = Math.round(Math.random() * 10000)) {
    const _favElement = document.createElement('div');
    _favElement.setAttribute('id', `p-fav-${index || Math.round(Math.random() * 5000)}`);
    _favElement.classList.add('ave-favorite-star');
    _favElement.style.cssText = SETTINGS.CssProductFavStar();
    _favElement.textContent = '★';
    if (prod.isFav) _favElement.style.color = SETTINGS.FavStarColorChecked; // SETTINGS.FavStarColorChecked = Gelb;
    return _favElement;
}

/**
 * Creates the element that shows the date of the first or the last sighting.
 *
 * @param {Product} prod The product of the tile
 * @param {number} index The id of the element
 * @returns {Element} The created element
 */
function createFirstSeenElement(prod, index = Math.round(Math.random() * 10000)) {
    return createTimeSeenElement(prod, index, true);
}

/**
 * Creates the element that shows how long ago the product was seen.
 *
 * @param {Product} prod The product of the tile
 * @param {number} index The id of the element
 * @param {boolean} showFirstSeen true, if the first sighting should be shown
 * @returns {Element} The created element
 */
function createTimeSeenElement(prod, index = Math.round(Math.random() * 10000), showFirstSeen) {
    const _showFirstSeen = showFirstSeen === false || showFirstSeen === true ? showFirstSeen : SETTINGS.ShowFirstSeen || false;

    const _timeSeenElement = document.createElement('div');
    _timeSeenElement.setAttribute('id', `ave-p-timeSeen-${index || Math.round(Math.random() * 5000)}`);
    _timeSeenElement.classList.add('ave-last-seen');
    if (_showFirstSeen) {
        _timeSeenElement.textContent = 'First seen: ' + timeAgo(new Date(toTimestamp(prod.ts_firstSeen)));
    } else {
        _timeSeenElement.textContent = 'Last seen: ' + timeAgo(new Date(toTimestamp(prod.ts_lastSeen)));
    }
    _timeSeenElement.style.float = 'left';
    _timeSeenElement.style.display = 'flex';
    return _timeSeenElement;
}

/**
 * Formats a timestamp as a readable duration (e.g. "3 days ago").
 * @param {number} date The timestamp in seconds
 * @returns {string} The formatted duration
 */
function timeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);

    const interval = Math.floor(seconds / 31536000);

    if (interval > 1) {
        return interval + ' years ago';
    }
    if (interval === 1) {
        return interval + ' year ago';
    }

    const months = Math.floor(seconds / 2628000);
    if (months > 1) {
        return months + ' months ago';
    }
    if (months === 1) {
        return months + ' month ago';
    }

    const days = Math.floor(seconds / 86400);
    if (days > 1) {
        return days + ' days ago';
    }
    if (days === 1) {
        return days + ' day ago';
    }

    const hours = Math.floor(seconds / 3600);
    if (hours > 1) {
        return hours + ' hours ago';
    }
    if (hours === 1) {
        return hours + ' hour ago';
    }

    const minutes = Math.floor(seconds / 60);
    if (minutes > 1) {
        return minutes + ' minutes ago';
    }
    if (minutes === 1) {
        return minutes + ' minute ago';
    }

    return 'just now';
}

/**
 * Creates the button that shares the product.
 *
 * @param {Product} prod The product of the tile
 * @param {number} index The id of the button
 * @returns {Element} The created button
 */
function createShareElement(prod, index = Math.round(Math.random() * 10000)) {
    const _shareElement = document.createElement('div');
    _shareElement.setAttribute('id', `ave-p-share-${index || Math.round(Math.random() * 5000)}`);
    _shareElement.classList.add('ave-share');
    _shareElement.textContent = '🔗';
    _shareElement.style.float = 'left';
    _shareElement.style.display = 'flex';
    _shareElement.style.margin = '0';
    _shareElement.style.cursor = 'pointer';
    return _shareElement;
}

/**
 * Handles a click on the share button of a tile.
 * @param {Event} event The click event
 * @param {Product} _data The product of the tile
 */
function shareEventHandlerClick(event, _data) {
    if (_data.recommendation_id) {
        if (SETTINGS.DebugLevel > 1) console.log('[AVE]', _data);
        const newUrl = `${window.location.origin}/dp/${_data.asin}?vine-data=${encodeURIComponent(
            JSON.stringify({
                asin: _data.asin,
                isParentAsin: _data.parent_asin,
                recommendationId: _data.recommendation_id,
                tax: _data.tax
            })
        )}`;

        const urlParams = new URLSearchParams(window.location.search);
        let queueParam = currentMainPage;
        let pageParam = urlParams.get('page');
        if (pageParam == null) {
            pageParam = 1;
        }
        let page = '';

        switch (queueParam) {
            case PAGETYPE.OROGINAL_POTLUCK:
                queueParam = translate('share', 'myFSE', 'Mein FSE');
                page = `${translate('share', 'page', 'Seite:')} ${pageParam}`;
                break;
            case PAGETYPE.ORIGINAL_LAST_CHANCE:
                queueParam = translate('share', 'availableAll', 'Verfügbar für Alle');
                page = `${translate('share', 'page', 'Seite:')} ${pageParam}`;
                break;
            case PAGETYPE.ORIGINAL_SELLER:
                queueParam = translate('share', 'additional', 'Zusätzliche Artikel');
                page = `${translate('share', 'page', 'Seite:')} ${pageParam}`;
                break;
            default:
                queueParam = '';
                page = ``;
                break;
        }

        const shareText = `
${queueParam}
${page}
${_data.tax}

${newUrl}`;

        const inputRect = event.target.getBoundingClientRect();

        const scrollX = window.pageXOffset || document.documentElement.scrollLeft;
        const scrollY = window.pageYOffset || document.documentElement.scrollTop;

        const avePopup = document.createElement('div');
        avePopup.style.position = 'absolute';
        avePopup.style.zIndex = '9999';
        avePopup.style.padding = '5px';
        avePopup.style.top = `${inputRect.top + scrollY}px`;
        avePopup.style.left = `${inputRect.left + scrollX}px`;
        avePopup.style.border = '5px solid black';
        avePopup.style.borderRadius = '100vh';
        avePopup.style.backgroundColor = 'white';
        avePopup.style.transform = 'translate(-50%, -100%)';
        avePopup.style.opacity = '0';
        avePopup.style.transition = 'opacity 0.2s ease-in-out';

        navigator.clipboard
            .writeText(shareText)
            .then(() => {
                avePopup.innerText = translate('notifications', 'copySuccess', 'Text wurde in die Zwischenablage kopiert.');
            })
            .catch((err) => {
                avePopup.innerText = `${translate('notifications', 'copyError', 'Fehler beim Kopieren in die Zwischenablage:')}${err}`;
            });

        document.body.appendChild(avePopup);

        // Timeout 0ms for the next Event Cycle -> Give time to render
        setTimeout(() => {
            avePopup.style.opacity = '1';
        }, 0);

        setTimeout(() => {
            avePopup.style.opacity = '0';
            setTimeout(() => {
                avePopup.remove();
            }, 200);
        }, 3500);
    }
}

/**
 * Returns the prices of a product, that are shown on the tile.
 *
 * The prices are in the list data_estimated_tax_prices. A product with
 * variations has the prices of all its variations, a product without
 * variations has a list with one price.
 *
 * @param {Product} prod The product of the tile
 * @returns {number[]} The prices of the product, empty if no price is known
 */
function getTaxPrices(prod) {
    if (!prod || !Array.isArray(prod.data_estimated_tax_prices)) return [];
    return prod.data_estimated_tax_prices.filter((_prize) => Number.isFinite(_prize));
}

/**
 * Formats the tax prize of a product for the display.
 *
 * If the product has variations, the range from the lowest to the highest price
 * of the variations is shown. The currency is shown only once at the end of the
 * range. Otherwise the single price of the product is shown.
 *
 * @param {Product} prod The product of the tile
 * @returns {string} The formatted prize, or "--.--" if it is not known
 */
function formatTaxPrize(prod) {
    const _prizes = getTaxPrices(prod);
    if (_prizes.length === 0) return '--.--';

    let _currencySymbol = '';
    if (prod.data_tax_currency && prod.data_tax_currency == 'EUR') _currencySymbol = '€';
    // NOTE: A currency that is not known has no symbol, then there is no space
    // behind the price either.
    const _currencySuffix = _currencySymbol ? ` ${_currencySymbol}` : '';

    const _format = (_prize) => Intl.NumberFormat(undefined, { minimumFractionDigits: 2 }).format(_prize);

    if (_prizes.length === 1) return `${_format(_prizes[0])}${_currencySuffix}`;

    let _minPrize = _prizes[0];
    let _maxPrize = _prizes[0];
    for (const _prize of _prizes) {
        if (_prize < _minPrize) _minPrize = _prize;
        if (_prize > _maxPrize) _maxPrize = _prize;
    }
    return `${_format(_minPrize)} - ${_format(_maxPrize)}${_currencySuffix}`;
}

/**
 * Creates the element that shows the tax prize of the product.
 *
 * @param {Product} prod The product of the tile
 * @param {number} index The id of the element
 * @returns {Element} The created element
 */
function createTaxInfoElement(prod, index = Math.round(Math.random() * 10000)) {
    const _taxElement = document.createElement('span');
    _taxElement.setAttribute('id', `ave-taxinfo-${index}`);
    _taxElement.style.cssText = 'position: relative; transform: translate(0px, -30px); width: fit-content; right: 0px;';

    const _taxElement_span = document.createElement('span');
    _taxElement_span.setAttribute('id', `ave-taxinfo-${index}-text`);
    _taxElement_span.classList.add('ave-taxinfo-text');
    const _prize = formatTaxPrize(prod);
    if (SETTINGS.DebugLevel > 10) console.log('createTaxInfoElement(): We have a Taxprize of: ', _prize);
    _taxElement_span.innerText = `Tax Price: ${_prize}`;
    if (SETTINGS.DebugLevel > 10) console.log('createTaxInfoElement(): After innerText');

    _taxElement.appendChild(_taxElement_span);
    if (SETTINGS.DebugLevel > 10) console.log('createTaxInfoElement(): END', _taxElement);
    return _taxElement;
}

/**
 * Inserts an element directly after another one.
 * @param {Element} referenceNode The element to insert after
 * @param {Element} newNode The element to insert
 */
function insertHtmlElementAfter(referenceNode, newNode) {
    referenceNode.parentNode.insertBefore(newNode, referenceNode.nextSibling);
}

/**
 * Shows a list of products (new entries, favorites or search result) instead of
 * the products of Amazon.
 *
 * @param {number} siteType The type of the site (a value of PAGETYPE)
 * @param {Product[]} productArray The products to show
 * @param {function} cb The function that is called when the list is complete
 */
async function createProductSite(siteType, productArray, cb) {
    if (!productArray) return;

    const _showFirstSeen = SETTINGS.ShowFirstSeen || false;
    productArray = sort_by_key(productArray, _showFirstSeen ? 'ts_firstSeen' : 'ts_lastSeen');

    const _productArrayLength = productArray.length;
    const _fastCount = Math.min(_productArrayLength, SETTINGS.MaxItemsPerPage);
    if (SETTINGS.DebugLevel > 10) console.log(`Create Overview for ${_productArrayLength} Products`);

    // Remove Pagination
    const _paginations = document.querySelectorAll('.a-pagination');
    _paginations.forEach((_pagination) => {
        _pagination.remove();
    });

    const _contentContainer = document.querySelector('.a-section.vvp-tab-content');
    if (_contentContainer.querySelector('.vvp-no-offers-msg')) {
        _contentContainer.querySelector('.vvp-no-offers-msg').remove();
        const _tileStructure = document.createElement('div');
        _tileStructure.classList = 'a-section vvp-items-container';
        _tileStructure.innerHTML = `
        <div id="vvp-browse-nodes-container">
        </div>
        <div id="vvp-items-grid-container">
        <p>
        </p>
        <div id="vvp-items-grid" class="a-section">
        </div>
        </div>`;

        _contentContainer.appendChild(_tileStructure);
    }

    // Cear Left Nodes Container
    const _nodesContainer = document.getElementById('vvp-browse-nodes-container');
    if (_nodesContainer) _nodesContainer.innerHTML = '';

    // Items Grid Container
    const _tilesContainer = document.getElementById('vvp-items-grid-container');
    // NOTE: If the container is missing we trigger a reload, but JS execution
    //   continues briefly. In practice these DOM elements always exist on loaded
    //   Vine pages, so the TypeError below is a theoretical fallback only.
    if (!_tilesContainer) reloadPageWithSubpageTarget(siteType);

    // Edit Top Line
    if (_tilesContainer) {
        const _topLine = _tilesContainer.getElementsByTagName('p')[0];
        _topLine.innerHTML = `<p>Anzeigen von <strong>${_fastCount}</strong> von <strong>${_productArrayLength}</strong> Ergebnissen</p>`;
    }

    const _tilesGrid = document.getElementById('vvp-items-grid');
    if (!_tilesGrid) reloadPageWithSubpageTarget(siteType);
    // NOTE: See above — the reload is a fallback. In practice _tilesGrid is never
    //   null here, so the following line is safe.
    _tilesGrid.innerHTML = '';

    let _index = 0;
    let _returned = 0;

    for (; _index < _fastCount; _index++) {
        createTileFromProduct(productArray[_index], _index, (tile) => {
            _tilesGrid.append(tile);
            _returned++;
            if (SETTINGS.DebugLevel > 10) console.log(`Created Tile (${_returned}/${_fastCount})`);
            if (_returned == _fastCount) cb(true);
        }).catch((error) => {
            // The tile could not be created. It has to be counted as well, otherwise the
            // callback would never be called and the page would stay unfinished.
            console.error(`createProductSite(): could not create the tile: ${error}`);
            _returned++;
            if (_returned == _fastCount) cb(true);
        });
    }

    addLeftSideButtons(true);
}

/**
 * Prepares the page for the infinite scroll of the products.
 *
 * The pagination of Amazon is removed, because the products are appended while
 * the user scrolls.
 *
 * @param {number} siteType The type of the site (a value of PAGETYPE)
 * @param {function} cb The function that is called with the tile container
 */
async function createInfiniteScrollSite(siteType, cb) {
    if (SETTINGS.DebugLevel > 10) console.log(`Called createInfiniteScrollSite()`);

    // Remove Pagination
    const _paginations = document.querySelectorAll('.a-pagination');
    _paginations.forEach((_pagination) => {
        _pagination.remove();
    });

    const _contentContainer = document.querySelector('.a-section.vvp-tab-content');
    if (_contentContainer.querySelector('.vvp-no-offers-msg')) {
        _contentContainer.querySelector('.vvp-no-offers-msg').remove();
        const _tileStructure = document.createElement('div');
        _tileStructure.classList = 'a-section vvp-items-container';
        _tileStructure.innerHTML = `
        <div id="vvp-browse-nodes-container">
        </div>
        <div id="vvp-items-grid-container">
        <p>
        </p>
        <div id="vvp-items-grid" class="a-section">
        </div>
        </div>`;

        _contentContainer.appendChild(_tileStructure);
    }

    // Cear Left Nodes Container
    const _nodesContainer = document.getElementById('vvp-browse-nodes-container');
    if (_nodesContainer) _nodesContainer.innerHTML = '';

    // Items Grid Container
    const _tilesContainer = document.getElementById('vvp-items-grid-container');
    // NOTE: See createProductSite() for the same pattern. In practice the DOM is
    //   always present when this code runs, making the reload a theoretical fallback.
    if (!_tilesContainer) reloadPageWithSubpageTarget(siteType);

    // Edit Top Line
    if (_tilesContainer) {
        const _topLine = _tilesContainer.getElementsByTagName('p')[0];
        _topLine.innerHTML = '';
    }

    const _tilesGrid = document.getElementById('vvp-items-grid');
    if (!_tilesGrid) reloadPageWithSubpageTarget(siteType);
    // NOTE: Same as createProductSite(): _tilesGrid is never null in practice.
    _tilesGrid.innerHTML = '';

    addLeftSideButtons(true);
    cb(_tilesGrid);
}

/**
 * Appends the buffered tiles to the page, until the content is again above the
 * visible area.
 *
 * @param {function} cb The function that is called when the tiles were added
 */
async function appendInfiniteScrollTiles(cb = () => {}) {
    // Add tiles until the content is again above the visible area
    if (SETTINGS.DebugLevel > 10) console.log('appendInfiniteScrollTiles(): ', infiniteScrollTilesBufferArray);
    const _tilesContainer = document.getElementById('vvp-items-grid');

    let _stopCreation = false;
    let _createdCount = 0;
    while (infiniteScrollTilesBufferArray.length > 0 && !_stopCreation) {
        const _tile = infiniteScrollTilesBufferArray.shift();
        if (SETTINGS.EnableInfiniteScrollLiveQuerry) {
            _tilesContainer.appendChild(_tile);
            parseTileData(_tile)
                .then((_product) => {
                    if (SETTINGS.DebugLevel > 14)
                        console.log('Come Back from parseTileData <<<<<<<<<< INFINITYSCROLL <<<<<<<<<<<<<<<<<<<<<<<', _tile, _product);
                    addStyleToTile(_tile, _product);
                    addTileEventhandlers(_tile);
                })
                .catch((error) => {
                    // The tile could not be processed, remove it again, so that no half
                    // finished tile is left behind.
                    console.error(`appendInfiniteScrollTiles(): could not process the tile: ${error}`);
                    _tile.remove();
                });
        } else {
            createTileFromProduct(_tile)
                .then((_elem) => {
                    _tilesContainer.appendChild(_elem);
                    addTileEventhandlers(_elem);
                })
                .catch((error) => {
                    console.error(`appendInfiniteScrollTiles(): could not create the tile: ${error}`);
                });
        }

        if (_createdCount++ >= 100) _stopCreation = true;

        const _maxScrollHeight = Math.max(
            document.body.scrollHeight - window.innerHeight,
            document.documentElement.scrollHeight - window.innerHeight
        );
        if (_maxScrollHeight > window.scrollY + window.innerHeight * 2) _stopCreation = true;

        if (SETTINGS.DebugLevel > 10)
            console.log(`appendInfiniteScrollTiles(): Inside WHILE: _maxScrollHeigt: ${_maxScrollHeight} currPosition ${window.scrollY}`);
    }

    if (SETTINGS.DebugLevel > 10)
        console.log(`appendInfiniteScrollTiles(): After WHILE: left tile to create: ${infiniteScrollTilesBufferArray.length}`);
    cb(true);
}

/**
 * AVE PAGETYPE ENUM
 * @readonly
 * @enum {number}
 */
// NOTE: 'OROGINAL_POTLUCK' is a known typo for 'ORIGINAL_POTLUCK'. It is kept as-is
//   because the misspelling is consistent across all three usages (definition,
//   detectCurrentPageType, and createProductSite). Changing it now risks breaking any
//   external code or bookmarks that rely on the current enum value.
const PAGETYPE = {
    NEW_ITEMS: 0,
    FAVORITES: 1,
    ALL: 2,
    SEARCH_RESULT: 9,

    OROGINAL_POTLUCK: 100,
    ORIGINAL_LAST_CHANCE: 101,
    ORIGINAL_SELLER: 102
};

/**
 * Shows one of the sites of AVE (all products, favorites, new entries or the
 * result of a search).
 *
 * @param {number} type The type of the site (a value of PAGETYPE)
 * @param {Product[]} [data] The products of a search result
 */
function createNewSite(type, data) {
    // Unhightlight nav buttons
    const _btnContainer = document.getElementById('vvp-items-button-container');
    const _selected = _btnContainer.getElementsByClassName('a-button-selected');
    for (let i = 0; i < _selected.length; i++) {
        const _btn = _selected[i];
        _btn.classList.remove('a-button-selected');
        _btn.classList.add('a-button-normal');
        _btn.removeAttribute('aria-checked');
    }

    switch (type) {
        case PAGETYPE.NEW_ITEMS: {
            currentMainPage = PAGETYPE.NEW_ITEMS;
            database.getNewEntries().then((_prodArr) => {
                createProductSite(type, _prodArr, () => {
                    initTileEventHandlers();
                    const _btn = document.getElementById('ave-btn-list-new');
                    _btn.classList.add('a-button-selected');
                    _btn.setAttribute('aria-checked', true);
                });
            });
            break;
        }
        case PAGETYPE.FAVORITES: {
            currentMainPage = PAGETYPE.FAVORITES;
            database.getFavEntries().then((_prodArr) => {
                createProductSite(type, _prodArr, () => {
                    initTileEventHandlers();
                    // NOTE: The button has its own id, because the "all products" button
                    // used the same id as the favorites button.
                    const _btn = document.getElementById('ave-btn-favorites');
                    if (_btn) {
                        _btn.classList.add('a-button-selected');
                        _btn.setAttribute('aria-checked', true);
                    }
                });
            });
            break;
        }
        case PAGETYPE.ALL: {
            currentMainPage = PAGETYPE.ALL;
            createInfiniteScrollSite(currentMainPage, (_tilesContainer) => {
                const _btn = document.getElementById('ave-btn-all-products');
                if (_btn) {
                    _btn.classList.add('a-button-selected');
                    _btn.setAttribute('aria-checked', true);
                }
                const _baseUrl = aveGetVineBaseUrl();
                const _preloadPages = ['potluck', 'last_chance', 'encore'];
                infiniteScrollLastPreloadedPage = 1;
                infiniteScrollMaxPreloadPage = 100;
                infiniteScrollTilesBufferArray = [];

                if (SETTINGS.EnableInfiniteScrollLiveQuerry && _baseUrl) {
                    getTilesFromURL(`${_baseUrl}?queue=${_preloadPages[0]}`, (tiles1) => {
                        infiniteScrollTilesBufferArray = infiniteScrollTilesBufferArray.concat(tiles1);
                        appendInfiniteScrollTiles();
                        getTilesFromURL(`${_baseUrl}?queue=${_preloadPages[1]}`, (tiles2) => {
                            infiniteScrollTilesBufferArray = infiniteScrollTilesBufferArray.concat(tiles2);
                            appendInfiniteScrollTiles();
                            getTilesFromURL(`${_baseUrl}?queue=${_preloadPages[2]}`, (tiles3) => {
                                infiniteScrollTilesBufferArray = infiniteScrollTilesBufferArray.concat(tiles3);
                                appendInfiniteScrollTiles();
                                setTimeout(() => {
                                    handleInfiniteScroll(); // Just to trigger first preloads
                                }, 500);
                            });
                        });
                    });
                } else {
                    database.getAll().then((prodArr) => {
                        const _showFirstSeen = SETTINGS.ShowFirstSeen || false;
                        prodArr = sort_by_key(prodArr, _showFirstSeen ? 'ts_firstSeen' : 'ts_lastSeen');
                        infiniteScrollTilesBufferArray = prodArr;
                        appendInfiniteScrollTiles();
                    });
                }
            });
            break;
        }
        case PAGETYPE.SEARCH_RESULT: {
            currentMainPage = PAGETYPE.SEARCH_RESULT;
            createProductSite(type, data, () => {
                initTileEventHandlers();
            });
            break;
        }
    }
}

let lastGetTilesFromURLQuerry = 0;
/**
 * Loads a page of the Vine site and extracts its tiles.
 *
 * The page is fetched with the request of the userscript manager, so that it
 * does not need the cookies of the browser.
 *
 * @param {string} url The URL of the page
 * @param {function} cb The function that is called with the tiles
 */
function getTilesFromURL(url, cb = (_tilesArray) => {}) {
    if (lastGetTilesFromURLQuerry + SETTINGS.PageLoadMinDelay > Date.now()) {
        const _delay = Math.max(1, lastGetTilesFromURLQuerry + SETTINGS.PageLoadMinDelay - Date.now());
        console.warn(`getTilesFromURL() DELAYED for ${_delay}ms`);
        setTimeout(() => {
            getTilesFromURL(url, cb);
        }, _delay);
        return;
    }
    GM.xmlHttpRequest({
        method: 'GET',
        url: url,
        onload: function (response) {
            const _parser = new DOMParser();
            const _doc = _parser.parseFromString(response.responseText, 'text/html');
            lastGetTilesFromURLQuerry = Date.now();
            waitForHtmlElement(
                '#vvp-items-grid',
                (itemsContainer) => {
                    if (!itemsContainer) return;

                    if (SETTINGS.DebugLevel > 10) console.log('getTilesFromURL(): itemsContainer:', itemsContainer);
                    const _retArr = [];
                    const _elemArr = itemsContainer.querySelectorAll('.vvp-item-tile');
                    for (let i = 0; i < _elemArr.length; i++) {
                        _retArr.push(_elemArr[i].cloneNode(true));
                    }
                    cb(_retArr);

                    const _paginationData = getPageinationData();
                    if (_paginationData) infiniteScrollMaxPreloadPage = _paginationData.maxPage;
                },
                _doc
            );
        }
    });
}

let lastBtnEventhandlerClickTimeStamp = 0;
/**
 * Handles a click on the "more details" button of a tile. It loads the details
 * of the product from the Vine API and stores them in the database.
 *
 * NOTE: The details are loaded through the queue, so that the requests are made
 * one after the other. Otherwise the account of the user can be blocked
 * temporarily by Amazon.
 *
 * @param {Event} event The click event
 * @param {Product} data The product of the tile
 */
function btnEventhandlerClick(event, data) {
    if (lastBtnEventhandlerClickTimeStamp + 1000 >= Date.now()) return;
    lastBtnEventhandlerClickTimeStamp = Date.now();
    if (SETTINGS.DebugLevel > 10) console.log(`called btnEventhandlerClick(${JSON.stringify(event)}, ${JSON.stringify(data)})`);
    if (data.recommendation_id) {
        database
            .getById(data.recommendation_id)
            .then(async (prod) => {
                if (SETTINGS.DebugLevel > 10) console.log(`btnEventhandlerClick() got respose from DB:`, prod);
                if (!prod) return;
                prod.isNew = 0;
                await requestProductDetailsQueued(prod);
            })
            .catch((error) => {
                console.error(`btnEventhandlerClick(): could not get the product details: ${error}`);
            });
    }
}

/**
 * Handles a click on the star of a tile. It marks the product as favorite and
 * removes the mark again on the next click.
 *
 * If the product is marked as favorite, the price details are loaded from the
 * Vine API (if the setting is enabled). They are not loaded during the scan,
 * because Amazon blocks the account temporarily if too many requests are made
 * in a short time.
 *
 * @param {Event} event The click event
 * @param {Product} data The product of the tile
 */
function favStarEventhandlerClick(event, data) {
    if (SETTINGS.DebugLevel > 10) console.log(`called favStarEventhandlerClick(${JSON.stringify(event)}, ${JSON.stringify(data)})`);
    if (data.recommendation_id) {
        database.getById(data.recommendation_id).then((prod) => {
            if (SETTINGS.DebugLevel > 10) console.log(`favStarEventhandlerClick() got respose from DB:`, prod);
            if (prod) {
                prod.isFav = 1 - prod.isFav;
                database
                    .update(prod)
                    .then(() => {
                        // The details are only loaded when the product became a
                        // favorite, not when the mark was removed again.
                        // NOTE: The loading is started before the tile is updated,
                        // because an error in the update would otherwise stop the
                        // loading of the details.
                        if (prod.isFav) loadProductDetailsIfEnabled(prod);
                        updateTileStyle(prod);
                    })
                    .catch((error) => {
                        console.error(`favStarEventhandlerClick(): could not update the product: ${error}`);
                    });
            }
        });
    }
}

/**
 * Updates Style and Text of all the Product Tiles of a product.
 *
 * NOTE: A product can be shown in more than one tile, e.g. in the list of the
 * new entries and in the list of all products. All of them are updated, because
 * the details can arrive asynchronously, long after the tile was created.
 *
 * @param {Product} prod The product of the tiles
 */
function updateTileStyle(prod) {
    if (SETTINGS.DebugLevel > 10) console.log(`Called updateTileStyle(${JSON.stringify(prod, null, 4)})`);
    if (!prod) return;
    const _tiles = document.getElementsByClassName('vvp-item-tile');
    const _tilesLength = _tiles.length;

    if (SETTINGS.DebugLevel > 10) console.log(`Searching for tile with id ${prod.id}`);
    for (let i = 0; i < _tilesLength; i++) {
        const _tile = _tiles[i];
        const _id = _tile.getAttribute('data-recommendation-id');

        if (_id == prod.data_recommendation_id) {
            if (SETTINGS.DebugLevel > 10) console.log(`Found Tile with id: ${prod.id}`);
            _tile.setAttribute(
                'style',
                prod.isFav ? SETTINGS.CssProductFavTag : prod.isNew ? SETTINGS.CssProductNewTag : SETTINGS.CssProductDefault
            );
            const _favStar = _tile.querySelector('.ave-favorite-star');
            if (_favStar) _favStar.style.color = prod.isFav ? SETTINGS.FavStarColorChecked : 'white'; // SETTINGS.FavStarColorChecked = Gelb;

            // The prize is written as a whole, because the element is created
            // before the details were loaded and still shows the placeholder.
            const _taxValueElem = _tile.querySelector('.ave-taxinfo-text');
            if (_taxValueElem) {
                _taxValueElem.innerText = `Tax Price: ${formatTaxPrize(prod)}`;
            }
        }
    }
}

// Adds Eventhandler to Product Buttons
/**
 * Adds the event handlers to all tiles of the current page.
 */
function initTileEventHandlers() {
    if (SETTINGS.DebugLevel > 10)
        console.log(
            'Called inttTileEventHandlers() >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>'
        );
    const _tiles = document.getElementsByClassName('vvp-item-tile');
    const _tileLength = _tiles.length;
    for (let i = 0; i < _tileLength; i++) {
        if (SETTINGS.DebugLevel > 10) console.log(`Adding Eventhandler to Tile ${i}`);
        const _currTile = _tiles[i];
        addTileEventhandlers(_currTile);
    }
}

/**
 * Adds the event handlers to a single tile.
 * @param {Element} _currTile The tile
 */
function addTileEventhandlers(_currTile) {
    if (SETTINGS.DebugLevel > 10) console.log('Tile Event Handler');
    const _btn = _currTile.querySelector('.vvp-details-btn input');

    const _data = new Object();
    _data.asin = _btn.getAttribute('data-asin');
    _data.parent_asin = _btn.getAttribute('data-is-parent-asin');
    _data.recommendation_id = _btn.getAttribute('data-recommendation-id');

    waitForHtmlElement(
        '[id^="ave-taxinfo-"]',
        (elem) => {
            _data.tax = elem?.textContent;
        },
        _currTile
    );

    const _childs = _btn.childNodes;
    _btn.addEventListener('click', (event) => {
        btnEventhandlerClick(event, _data);
    });

    for (let j = 0; j < _childs.length; j++) {
        if (SETTINGS.DebugLevel > 10) console.log(`Adding Eventhandler to Children ${j} of Tile ${_currTile}`);
        _childs[j].addEventListener('click', (event) => {
            btnEventhandlerClick(event, _data);
        });
    }

    waitForHtmlElement(
        '.ave-favorite-star',
        (elem) => {
            if (!elem) return;

            elem.addEventListener('click', (event) => {
                favStarEventhandlerClick(event, _data);
            });
        },
        _currTile
    );

    waitForHtmlElement(
        '.ave-share',
        (elem) => {
            if (!elem) return;

            elem.addEventListener('click', (event) => {
                shareEventHandlerClick(event, _data);
            });
        },
        _currTile
    );
}

/**
 * Finishes the initialisation of the page after all tiles were processed.
 */
function completeDelayedInit() {
    initTileEventHandlers();

    // NOTE: The whole list of the categories is loaded in the background when it is
    // missing or older than a day. It has priority over the scan (see scanLoop()).
    const _loadCategories = () => {
        loadCategoryListInBackground().catch((error) => {
            const _reason = error?.message || error || 'unknown error';
            console.error(`completeDelayedInit(): the categories could not be loaded: ${_reason}`);
        });
    };
    _loadCategories();
    setInterval(_loadCategories, CATEGORY_LOAD_CHECK_INTERVAL_SECONDS * 1000);
}

// Populate settings only once per render to avoid duplicates on re-open.
/**
 * Fill the settings container with controls defined in SETTINGS_USERCONFIG_DEFINES.
 */
function populateSettingsContainer() {
    const _settingsContent = document.body.querySelector('[data-a-name="ave-settings"]');
    if (!_settingsContent) return;
    const _settingsContainer = _settingsContent.querySelector('#ave-settings-container');
    if (!_settingsContainer) return;
    if (_settingsContainer.getAttribute('data-ave-populated') === '1') return;

    _settingsContainer.innerHTML = '';
    for (const elem of SETTINGS_USERCONFIG_DEFINES) {
        if (SETTINGS.DebugLevel > 1) console.log('Creating Settings Menu Element: ', elem);
        _settingsContainer.appendChild(createSettingsMenuElement(elem));
    }
    _settingsContainer.setAttribute('data-ave-populated', '1');
}

/**
 * Inject the AVE settings tab into the Vine navigation bar.
 */
function addAveSettingsTab() {
    waitForHtmlElement('.vvp-tab-set-container > ul', (_upperButtonsContainer) => {
        if (!_upperButtonsContainer) return;

        const _upperSettingsButton = document.createElement('li');
        _upperSettingsButton.id = 'vvp-ave-settings-tab';
        _upperSettingsButton.classList = 'a-tab-heading';
        _upperSettingsButton.role = 'presentation';
        _upperSettingsButton.innerHTML += `<a role="tab" aria-selected="false" tabindex="-1">${translate('buttons', 'settingsTab', 'AVE Einstellungen')}</a>`;

        _upperSettingsButton.addEventListener('click', function () {
            const _upperButtons = document.body.querySelectorAll('.a-tab-container.vvp-tab-set-container > ul > li');
            _upperButtons.forEach((element) => element.classList.remove('a-active'));

            const _contentContainer = document.body.querySelectorAll('.a-tab-container.vvp-tab-set-container > div');
            _contentContainer.forEach((element) => element.classList.add('a-hidden'));
            if (SETTINGS.DebugLevel > 1) console.log(_contentContainer);

            _upperSettingsButton.classList.add('a-active');
            const _settingsContent = document.body.querySelector('[data-a-name="ave-settings"]');
            _settingsContent.classList.remove('a-hidden');

            populateSettingsContainer();
        });

        _upperButtonsContainer.appendChild(_upperSettingsButton);
    });
}

/**
 * Build the settings panel container and insert it into the tab set.
 */
/**
 * The CSS of the settings menu.
 *
 * NOTE: The CSS was a template literal inside addAVESettingsMenu(). It was moved
 * into its own constant, because the function was mostly CSS and the linter
 * counted the whole block as function lines.
 */
const AVE_SETTINGS_CSS = `
:root {
  --toggleSliderSize: 1;
  --numberBorder: 1px;
  --numberPadding: 2px;
  --itemHeight: 21px;
}
.ave-settings-container {
  display: grid;
}

.ave-settings-container label {
  padding: 0;
}

.ave-settings-container input[type="number"] {
  width: 75px;
  height: 21px;
  border: var(--numberBorder) solid #888C8C;
  padding: var(--numberPadding);
}

.ave-settings-container input[type="color"] {
  width: 30px;
  padding: 0;
  border: 1px solid darkgrey;
  border-radius: 6px;
  cursor: pointer;
  height: var(--itemHeight);
}

.ave-settings-container input[type="text"] {
  width: 500px;
}

.ave-settings-item{
  display: inline-flex;
  align-items: center;
  margin: 5px 0;
  height: var(--itemHeight);
}

.ave-item-left {
  display: flex;
  align-items: center;
  justify-content: center;
}

.ave-item-right {

}

.ave-item-right > label {

}

.ave-settings-item > * >.ave-settings-label-setting {
  margin-left: 5px;
}

.ave-settings-item > * >.ave-settings-label-setting:hover{
  color: red;
}

/* An item with a list (the categories of the turbo scan) is as high as the list */
.ave-settings-item-tall {
  height: auto;
  align-items: flex-start;
}

/* The list of the categories (turbo scan) */
.ave-category-list {
  display: none;
  width: 320px;
  max-height: 260px;
  overflow-y: auto;
  /* A long name is wrapped, so that the list does not scroll sideways */
  overflow-x: hidden;
  border: 1px solid rgba(128, 128, 128, .5);
  border-radius: 4px;
  padding: 4px;
  background-color: white;
  color: black;
  font-size: 13px;
}

.ave-category-row {
  display: flex;
  /* The checkbox stays at the top when a name is wrapped */
  align-items: flex-start;
  line-height: 1.4;
}

.ave-category-row label {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  cursor: pointer;
  overflow-wrap: anywhere;
}

/*
 * The arrow of a main category. The width is fixed, so that the checkboxes of
 * all main categories are in the same column.
 */
.ave-category-toggle {
  flex: 0 0 18px;
  text-align: center;
  cursor: pointer;
  user-select: none;
}

/*
 * The sub categories of a main category. The margin is the width of the arrow,
 * so that a sub category starts where the checkbox of its main category is.
 */
.ave-category-children {
  margin-left: 22px;
  border-left: 1px dotted rgba(128, 128, 128, .5);
}

.ave-category-error {
  width: 320px;
  color: rgb(255, 0, 0);
}

/* A sub category of a selected main category can not be changed on its own */
.ave-category-row input:disabled + span {
  opacity: .55;
}

/* Add this attribute to the element that needs a tooltip */
[data-ave-tooltip] {
  position: relative;
  z-index: 2;
  cursor: pointer;
}

/* Hide the tooltip content by default */
[data-ave-tooltip]:before,
[data-ave-tooltip]:after {
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
}

/* Position tooltip above the element */
[data-ave-tooltip]:before {
  position: absolute;
  bottom: -50%;
  /* left: calc(150% + 10px); */
  margin-bottom: 5px;
  margin-left: calc(100% + 10px);
  padding: 7px;
  width: 320px;
  -webkit-border-radius: 3px;
  -moz-border-radius: 3px;
  border-radius: 3px;
  background-color: hsla(0, 0%, 20%, 0.9);
  color: #fff;
  content: attr(data-ave-tooltip);
  text-align: center;
  font-size: 14px;
  line-height: 1.2;
  /* NOTE: A long word, e.g. a URL, does not fit into the tooltip and would be
     cut off. The word is broken up, so that it stays inside of the tooltip. */
  overflow-wrap: break-word;
  word-break: break-word;
}

/* Triangle hack to make tooltip look like a speech bubble */
[data-ave-tooltip]:after {
  position: absolute;
  bottom: 25%;
  /* left: 50%; */
  margin-left: calc(0% + 5px);
  width: 0;
  border-right: 5px solid hsla(0, 0%, 20%, 0.9);
  border-bottom: 5px solid transparent;
  border-top: 5px solid transparent;
  content: " ";
  font-size: 0;
  line-height: 0;
}

/* Show tooltip content on hover */
[data-ave-tooltip]:hover:before,
[data-ave-tooltip]:hover:after,
[data-ave-tooltip]:focus-within:before,
[data-ave-tooltip]:focus-within:after{
  visibility: visible;
  opacity: 1;
}

.ave-settings-label-switch{
  position: relative;
  display: inline-block;
  width: calc(var(--toggleSliderSize) * 30px);
  height: calc(var(--toggleSliderSize) * 17px);
}

.ave-settings-switch-toggle-slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #ccc;
  transition: 0.4s;
  border-radius: calc(var(--toggleSliderSize) * 17px);
}

.ave-settings-switch-toggle-slider:before{
  position: absolute;
  content: "";
  height: calc(var(--toggleSliderSize) * 13px);
  width: calc(var(--toggleSliderSize) * 13px);
  left: calc(var(--toggleSliderSize) * 2px);
  bottom: calc(var(--toggleSliderSize) * 2px);
  background-color: white;
  transition: 0.4s;
  border-radius: 50%;
}

input:checked + .ave-settings-switch-toggle-slider {
  background-color: #2196F3;
}

input:checked + .ave-settings-switch-toggle-slider:before {
  transform: translateX(calc(var(--toggleSliderSize) * 13px));
}

.ave-settings-label-switch input{
  display: none
}

.ave-keyword-wrapper {
  margin: 0 0 25px;
}

/* NOTE: The name of the keywords is the heading of the section of the desktop
   notifications, so the heading of the wrapper is not shown twice. The element
   stays in the DOM - the settings UI is verified against the created DOM - only
   its display is switched off. */
.ave-keyword-wrapper h4 {
  display: none;
}

.ave-keyword-input {
  width: fit-content;
}

.ave-keyword-input button {
font-weight: bold;
}

.ave-keyword-list-wrapper {
  margin-top: 10px;
}

.ave-keyword-list-wrapper table {
  border-collapse: collapse;
  width: 500px;
}

.ave-keyword-list-wrapper > table td {
  border: 1px solid #000000;
  text-align: left;
  padding: 8px;
}

/* The first cell holds the button that changes the keyword, the second cell the
   button that deletes it. */
.ave-keyword-list-wrapper > table td:first-child,
.ave-keyword-list-wrapper > table td:nth-child(2) {
  width: 25px;
  text-align: center;
  vertical-align: middle;
}

/* NOTE: The pencil is a character and not an icon of Amazon, so its size has to
   be set like the size of the icon that deletes the keyword. */
.ave-icon-edit {
  font-style: normal;
  font-size: 18px;
  line-height: 1;
}

/* The input replaces the text of the keyword while the keyword is changed. */
.ave-keyword-edit {
  width: 100%;
  box-sizing: border-box;
  padding: 2px 4px;
}

.ave-keyword-list-wrapper > table tr:nth-child(even) {
  background-color: #dddddd;
}

.ave-keyword-list-wrapper #list-delete {
  width: 75px;
  text-align: center;
}

.ave-keyword-list-wrapper > table button {
  display: flex;
  margin: auto;
  background-color: inherit;
  border: none;
}

.ave-input-button {
  border: none;
  background: none;
  margin: 3px;
}

::-webkit-color-swatch-wrapper {
  padding: 0;
}

::-webkit-color-swatch{
  border: 0;
  border-radius: 5px;
}

::-moz-color-swatch,
::-moz-focus-inner{
  border: 0;
}

::-moz-focus-inner{
  padding: 0;
}
`;

/**
 * Adds the panel with the settings of AVE to the tab set of the Vine page.
 */
function addAVESettingsMenu() {
    waitForHtmlElement('.a-tab-container.vvp-tab-set-container', (_tabContainer) => {
        if (!_tabContainer) return;

        const _boxContainer = document.createElement('div');
        _boxContainer.setAttribute('data-a-name', 'ave-settings');
        _boxContainer.classList = 'a-box a-box-tab a-tab-content a-hidden';
        _boxContainer.role = 'tabpanel';
        _boxContainer.tabindex = '0';

        const _contentContainer = document.createElement('div');
        _contentContainer.classList = 'a-box-inner';

        _boxContainer.appendChild(_contentContainer);
        _tabContainer.appendChild(_boxContainer);

        // After a language change reload, restore the settings tab view.
        if (localStorage.getItem('AVE_OPEN_SETTINGS_TAB') === '1') {
            localStorage.removeItem('AVE_OPEN_SETTINGS_TAB');
            waitForHtmlElement('#vvp-ave-settings-tab', (_settingsTab) => {
                if (_settingsTab) {
                    _settingsTab.click();
                }
            });
        }

        _contentContainer.innerHTML = `
    <style>
${AVE_SETTINGS_CSS}
    </style>

    <div id="ave-settings-header" style="margin-bottom: 10px"><h3>${translate('settings', 'header', `Einstellungen ${AVE_TITLE} - Version ${AVE_VERSION}`, AVE_TITLE, AVE_VERSION)}</h3></div>
    <div id="ave-settings-container" class="ave-settings-container">


</div>
    `;

        // Ensure the container exists before populating controls.
        waitForHtmlElement(
            '#ave-settings-container',
            () => {
                populateSettingsContainer();
            },
            _contentContainer
        );
    });
}
/**
 * Creates the left part of a settings item (the input control).
 * @param {string} className The CSS class of the created div
 * @returns {Element} The created div
 */
function createSettingsItemLeft(className = 'ave-item-left') {
    const _elem = document.createElement('div');
    _elem.classList.add(className);
    return _elem;
}

/**
 * Creates the right part of a settings item (the label with the tooltip).
 * @param {string} labelName The name of the setting
 * @param {string} labelDescription The description of the setting
 * @returns {Element} The created div
 */
function createSettingsItemRight(labelName, labelDescription) {
    const _elem = document.createElement('div');
    _elem.classList.add('ave-item-right');
    _elem.innerHTML = `<label class="ave-settings-label-setting" data-ave-tooltip="${labelDescription}">${labelName}</label>`;
    return _elem;
}

/**
 * Creates a settings item with a switch.
 * @param {object} dat The definition of the setting
 * @param {Element} _elem The element of the setting
 * @param {string} _labelName The name of the setting
 * @param {string} _labelDescription The description of the setting
 */
function createSettingsBoolElement(dat, _elem, _labelName, _labelDescription) {
    const _elem_item_left = createSettingsItemLeft();
    const _elem_item_left_label = document.createElement('label');
    _elem_item_left_label.classList.add('ave-settings-label-switch');
    const _elem_item_left_label_input = document.createElement('input');
    _elem_item_left_label_input.type = 'checkbox';
    _elem_item_left_label_input.className = 'ave-input-binary';
    _elem_item_left_label_input.setAttribute('ave-data-key', dat.key);
    // NOTE: Every value that is not false means that the setting is switched on,
    // so that a broken value in the stored settings cannot switch it off silently.
    _elem_item_left_label_input.checked = SETTINGS[dat.key] !== false;
    _elem_item_left_label_input.addEventListener('click', (event) => {
        console.log('This is a Boolean Value Input', event);
        SETTINGS[dat.key] = event.target.checked;
        SETTINGS.save();
        // A button can depend on this setting, so its state has to be updated.
        updateSettingsButtonStates();
    });

    const _elem_item_left_label_span = document.createElement('span');
    _elem_item_left_label_span.classList.add('ave-settings-switch-toggle-slider');

    _elem_item_left_label.appendChild(_elem_item_left_label_input);
    _elem_item_left_label.appendChild(_elem_item_left_label_span);
    _elem_item_left.appendChild(_elem_item_left_label);
    _elem.appendChild(_elem_item_left);

    _elem.appendChild(createSettingsItemRight(_labelName, _labelDescription));
}

/**
 * Shows or hides the availability of a button of the settings.
 *
 * @param {object} dat The definition of the setting
 * @param {Element} label The label element that carries the background colour
 * @param {HTMLButtonElement} button The button
 */
function applySettingsButtonState(dat, label, button) {
    const _isEnabled = typeof dat.btnEnabled === 'function' ? dat.btnEnabled() : true;
    button.disabled = !_isEnabled;
    label.style.backgroundColor = _isEnabled ? dat.bgColor || '' : DISABLED_SETTINGS_BUTTON_COLOR;
}

/**
 * Updates the availability of all buttons of the settings.
 *
 * NOTE: It is called when a setting is changed, because the availability of a
 * button can depend on it (the button that starts a new scan needs the
 * background scan to be switched on for example).
 */
function updateSettingsButtonStates() {
    for (const _define of SETTINGS_USERCONFIG_DEFINES) {
        if (_define.type !== 'button' || typeof _define.btnEnabled !== 'function' || !_define.key) continue;

        const _elem = document.querySelector(`[ave-config-key="${_define.key}"]`);
        if (!_elem) continue;
        const _button = _elem.querySelector('button.ave-input-button');
        if (!_button) continue;

        applySettingsButtonState(_define, _button.parentElement, _button);
    }
}

/**
 * Creates a settings item with a password input.
 * @param {object} dat The definition of the setting
 * @param {Element} _elem The element of the setting
 * @param {string} _labelName The name of the setting
 * @param {string} _labelDescription The description of the setting
 */
function createSettingsPasswordElement(dat, _elem, _labelName, _labelDescription) {
    const _elem_item_left = createSettingsItemLeft();
    const _elem_item_left_input = document.createElement('input');
    _elem_item_left_input.type = 'password';
    _elem_item_left_input.className = 'ave-input-number';
    _elem_item_left_input.style.width = '300px';
    _elem_item_left_input.setAttribute('ave-data-key', dat.key);
    _elem_item_left_input.setAttribute('value', SETTINGS[dat.key]);
    _elem_item_left_input.setAttribute('value', SETTINGS[dat.key]);
    _elem_item_left_input.addEventListener('change', (event) => {
        console.log('This is a Password Value Input', event);

        SETTINGS[dat.key] = event.target.value;
        SETTINGS.save();
    });
    _elem_item_left.appendChild(_elem_item_left_input);
    _elem.appendChild(_elem_item_left);

    _elem.appendChild(createSettingsItemRight(_labelName, _labelDescription));
}

/**
 * Creates a settings item with an URL input.
 * @param {object} dat The definition of the setting
 * @param {Element} _elem The element of the setting
 * @param {string} _labelName The name of the setting
 * @param {string} _labelDescription The description of the setting
 */
function createSettingsUrlElement(dat, _elem, _labelName, _labelDescription) {
    const _elem_item_left = createSettingsItemLeft();
    const _elem_item_left_input = document.createElement('input');
    _elem_item_left_input.type = 'url';
    _elem_item_left_input.className = 'ave-input-number';
    _elem_item_left_input.style.width = '300px';
    _elem_item_left_input.setAttribute('ave-data-key', dat.key);
    _elem_item_left_input.setAttribute('value', SETTINGS[dat.key]);
    _elem_item_left_input.addEventListener('change', (event) => {
        console.log('This is a URL Value Input', event);

        let _url = event.target.value;
        if (_url.length > 0) {
            if (!_url.endsWith('/')) _url = _url + '/';
            if (!(_url.startsWith('http://') || _url.startsWith('https://'))) _url = 'https://' + _url;
        }
        event.target.value = _url;
        SETTINGS[dat.key] = event.target.value;
        SETTINGS.save();
    });
    _elem_item_left.appendChild(_elem_item_left_input);
    _elem.appendChild(_elem_item_left);

    _elem.appendChild(createSettingsItemRight(_labelName, _labelDescription));
}

/**
 * Creates a settings item with a number input.
 * @param {object} dat The definition of the setting
 * @param {Element} _elem The element of the setting
 * @param {string} _labelName The name of the setting
 * @param {string} _labelDescription The description of the setting
 */
function createSettingsNumberElement(dat, _elem, _labelName, _labelDescription) {
    const _elem_item_left = createSettingsItemLeft();
    const _elem_item_left_input = document.createElement('input');
    _elem_item_left_input.type = 'number';
    _elem_item_left_input.className = 'ave-input-number';
    _elem_item_left_input.setAttribute('ave-data-key', dat.key);
    _elem_item_left_input.setAttribute('value', SETTINGS[dat.key]);
    if (!isNaN(dat.min)) _elem_item_left_input.setAttribute('min', dat.min);
    if (!isNaN(dat.max)) _elem_item_left_input.setAttribute('max', dat.max);
    _elem_item_left_input.addEventListener('change', (event) => {
        const _value = event.target.value;
        const _min = parseFloat(event.target.min);
        const _max = parseFloat(event.target.max);
        console.log('This is a Number Value Input', event);

        if (_value <= _max && _value >= _min) {
            console.log('Eingabe Valid');
            SETTINGS[dat.key] = parseInt(event.target.value);
            SETTINGS.save();
        } else {
            console.log('Eingabe Fehlerhaft');
        }
    });
    _elem_item_left_input.addEventListener('input', (event) => {
        const _value = event.target.value;
        const _min = parseFloat(event.target.min);
        const _max = parseFloat(event.target.max);

        if (_value <= _max && _value >= _min) {
            event.target.style.borderColor = 'inherit';
            event.target.style.color = 'inherit';
        } else {
            event.target.style.borderColor = 'red';
            event.target.style.color = 'red';
        }
    });
    _elem_item_left.appendChild(_elem_item_left_input);
    _elem.appendChild(_elem_item_left);

    _elem.appendChild(createSettingsItemRight(_labelName, _labelDescription));
}

/**
 * Creates a settings item with a button.
 * @param {object} dat The definition of the setting
 * @param {Element} _elem The element of the setting
 * @param {string} _labelName The name of the setting
 * @param {string} _labelDescription The description of the setting
 */
function createSettingsButtonElement(dat, _elem, _labelName, _labelDescription) {
    const _elem_item_left = createSettingsItemLeft();

    const _elem_item_left_input_label = document.createElement('label');
    _elem_item_left_input_label.setAttribute('data-ave-tooltip', _labelDescription);
    _elem_item_left_input_label.setAttribute('class', 'a-button');
    _elem_item_left_input_label.style.width = '250px';
    if (dat.bgColor) _elem_item_left_input_label.style.backgroundColor = dat.bgColor;
    const _elem_item_left_input = document.createElement('button');
    _elem_item_left_input.type = 'button';
    _elem_item_left_input.className = 'ave-input-button';

    _elem_item_left_input.innerText = _labelName;
    // A button can depend on another setting. Then it is shown grey as long as
    // the other setting is switched off (see updateSettingsButtonStates()).
    if (typeof dat.btnEnabled === 'function') applySettingsButtonState(dat, _elem_item_left_input_label, _elem_item_left_input);
    _elem_item_left_input.addEventListener('click', (event) => {
        console.log('This is a button Input', event);
        if (_elem_item_left_input.disabled) return;
        if (dat.btnClick) dat.btnClick();
    });

    _elem_item_left_input_label.appendChild(_elem_item_left_input);
    _elem_item_left.appendChild(_elem_item_left_input_label);
    _elem.appendChild(_elem_item_left);
}

/**
 * Creates a settings item with a color input.
 * @param {object} dat The definition of the setting
 * @param {Element} _elem The element of the setting
 */
function createSettingsColorElement(dat, _elem) {
    const _elem_item_left = createSettingsItemLeft();
    const _elem_item_left_input = document.createElement('input');
    _elem_item_left_input.type = 'color';
    _elem_item_left_input.className = 'ave-input-color';
    _elem_item_left_input.setAttribute('ave-data-key', dat.key);
    _elem_item_left_input.setAttribute('value', colorToHex(SETTINGS[dat.key]));
    _elem_item_left_input.addEventListener('change', (event) => {
        console.log('This is a Color Value Input', event);
        SETTINGS[dat.key] = event.target.value;
        SETTINGS.save();
    });
    _elem_item_left.appendChild(_elem_item_left_input);
    _elem.appendChild(_elem_item_left);

    const _elem_item_right = document.createElement('div');
    _elem_item_right.classList.add('ave-item-right');
    _elem_item_right.innerHTML = `<label class="ave-settings-label-setting" data-ave-tooltip="${dat.description && dat.description != '' ? dat.description : dat.name}">${dat.name}</label>`;

    _elem.appendChild(_elem_item_right);
}

/**
 * Creates a settings item with a select dropdown.
 * @param {object} dat The definition of the setting
 * @param {Element} _elem The element of the setting
 */
function createSettingsSelectElement(dat, _elem) {
    const _elem_item_left = createSettingsItemLeft();
    const _elem_item_left_input = document.createElement('select');
    _elem_item_left_input.className = 'ave-input-number';
    _elem_item_left_input.style.width = '300px';
    _elem_item_left_input.style.height = '21px';
    _elem_item_left_input.setAttribute('ave-data-key', dat.key);

    if (dat.options && Array.isArray(dat.options)) {
        dat.options.forEach((opt) => {
            const _option = document.createElement('option');
            _option.value = opt;
            _option.textContent = opt;
            _option.selected = opt === SETTINGS[dat.key];
            _elem_item_left_input.appendChild(_option);
        });
    }

    _elem_item_left_input.addEventListener('change', (event) => {
        console.log('This is a Select Input', event);
        SETTINGS[dat.key] = event.target.value;
        SETTINGS.save();
        if (dat.key === 'UI_LANGUAGE') {
            localStorage.setItem('AVE_OPEN_SETTINGS_TAB', '1');
            window.location.reload();
        }
    });
    _elem_item_left.appendChild(_elem_item_left_input);
    _elem.appendChild(_elem_item_left);

    const _elem_item_right = document.createElement('div');
    _elem_item_right.classList.add('ave-item-right');
    const _labelName = dat.key === 'UI_LANGUAGE' ? translate('settings', 'languageLabel', 'Sprache') : dat.name;
    const _labelDescription = dat.description && dat.description != '' ? dat.description : _labelName;
    _elem_item_right.innerHTML = `<label class="ave-settings-label-setting" data-ave-tooltip="${_labelDescription}">${_labelName}</label>`;

    _elem.appendChild(_elem_item_right);
}

/**
 * Creates a settings item that is only a title (a separator between the sections).
 * @param {object} dat The definition of the setting
 * @param {Element} _elem The element of the setting
 * @param {string} _labelName The name of the setting
 */
function createSettingsTitleElement(dat, _elem, _labelName) {
    const _elem_spacer_horizontal = document.createElement('hr');
    _elem_spacer_horizontal.style.width = '100%';

    const _elem_spacer_title = document.createElement('h4');
    _elem_spacer_title.textContent = _labelName;

    _elem.style.height = 'fit-content';
    _elem.style.display = 'flex';
    _elem.style.flexWrap = 'wrap';
    _elem.appendChild(_elem_spacer_horizontal);
    _elem.appendChild(_elem_spacer_title);
}

/**
 * Creates the list of the keywords of a setting.
 * @param {object} dat The definition of the setting
 * @returns {Element} The created list
 */
function createSettingsKeywordsList(dat) {
    const _elem_keyword_list = document.createElement('div');
    _elem_keyword_list.classList.add('ave-keyword-list-wrapper');
    const _elem_keyword_list_table = document.createElement('table');
    const _elem_keyword_list_table_tbody = document.createElement('tbody');
    _elem_keyword_list_table_tbody.setAttribute('id', dat.key);
    for (let i = 0; i < SETTINGS[dat.key].length; i++) {
        _elem_keyword_list_table_tbody.appendChild(createSettingsKeywordsTableElement(dat, i, SETTINGS[dat.key][i]));
    }
    _elem_keyword_list_table.appendChild(_elem_keyword_list_table_tbody);
    _elem_keyword_list.appendChild(_elem_keyword_list_table);
    return _elem_keyword_list;
}

/**
 * Writes the keywords of a setting back into the settings and rebuilds the list.
 * @param {object} dat The definition of the setting
 */
function updateSettingsKeywordsList(dat) {
    const _table = document.getElementById(dat.key);
    _table.innerHTML = '';
    for (let i = 0; i < SETTINGS[dat.key].length; i++) {
        _table.appendChild(createSettingsKeywordsTableElement(dat, i, SETTINGS[dat.key][i]));
    }
}

/**
 * Creates a settings item with a textarea for the keywords.
 * @param {object} dat The definition of the setting
 * @param {Element} _elem The element of the setting
 * @param {string} _labelName The name of the setting
 * @param {string} _labelDescription The description of the setting
 * @param {string} _inputPlaceholder The placeholder of the textarea
 */
function createSettingsKeywordsElement(dat, _elem, _labelName, _labelDescription, _inputPlaceholder) {
    if (SETTINGS[dat.key].length > 0) {
        SETTINGS[dat.key].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
    }

    _elem.classList.remove('ave-settings-item');
    _elem.classList.add('ave-keyword-wrapper');
    _elem.innerHTML = `<h4>${_labelName}</h4>`;
    const _elem_keyword_input = document.createElement('div');
    _elem_keyword_input.innerHTML = '<span></span>';
    _elem_keyword_input.classList.add('ave-keyword-input');

    const _elem_keyword_input_label = document.createElement('label');
    _elem_keyword_input_label.setAttribute('data-ave-tooltip', _labelDescription);

    const _elem_keyword_input_input = document.createElement('textarea');
    _elem_keyword_input_input.setAttribute('cols', 70);
    _elem_keyword_input_input.setAttribute('rows', 1);
    _elem_keyword_input_input.setAttribute('placeholder', _inputPlaceholder || dat.inputPlaceholder);
    _elem_keyword_input_input.addEventListener('change', async (elm, ev) => {
        if (SETTINGS.DebugLevel > 1) console.log('EVENTHANDLER CHANGE:', elm, 'event:', ev);
        const _value = elm.target.value.trim();
        const _added = [];
        if (_value && _value.length > 0) {
            // NOTE: The names of the categories are loaded once for all lines and
            // only if a line really has a condition for a category, so that a plain
            // keyword does not load the list of the categories.
            const _hasCategory = _value
                .split('\n')
                .some((line) => [...line.matchAll(/\b([a-z]+)\s*[=!<>]/gi)].some((match) => aveIsConditionWord(match[1], 'category')));
            const _categoryNames = _hasCategory ? await aveGetCategoryNames() : [];

            for (let _key of _value.split('\n')) {
                _key = _key.trim();
                if (_key.length === 0) {
                    continue;
                }
                // NOTE: The abbreviations of the conditions are stored with the full
                // words and a condition for a category with the whole name of the
                // category (see aveExpandKeywordAbbreviations() and
                // aveExpandCategoryNames()).
                _key = aveExpandKeywordAbbreviations(_key);
                _key = aveExpandCategoryNames(_key, _categoryNames);
                if (!SETTINGS[dat.key].includes(_key) && !_added.includes(_key)) {
                    _added.push(_key);
                }
            }
        }
        // NOTE: The new keywords stand at the beginning of the list, so that the
        // user sees them right below the input and does not have to scroll through
        // a long list. The list is sorted alphabetically when the settings are
        // built (see the beginning of this function), so the order on the screen is
        // the sorted one again after a reload.
        if (_added.length > 0) {
            SETTINGS[dat.key].unshift(..._added);
        }
        SETTINGS.save();
        elm.target.value = '';
        updateSettingsKeywordsList(dat);
    });
    _elem_keyword_input_label.appendChild(_elem_keyword_input_input);
    _elem_keyword_input.appendChild(_elem_keyword_input_label);
    _elem.appendChild(_elem_keyword_input);

    _elem.appendChild(createSettingsKeywordsList(dat));
}

/**
 * Create a settings UI element based on its definition.
 * @param {object} dat
 * @returns {Element}
 */
function createSettingsMenuElement(dat) {
    const _labelKey = dat.key || dat.name;
    const _labelName = translate('settingsLabels', _labelKey, dat.name || '');
    const _labelDescription = translate('settingsDescriptions', _labelKey, dat.description || _labelName || '');
    const _inputPlaceholder = dat.inputPlaceholder ? translate('settingsPlaceholders', _labelKey, dat.inputPlaceholder) : '';

    const _elem = document.createElement('div');
    if (dat.key) _elem.setAttribute('ave-config-key', dat.key);
    _elem.classList.add('ave-settings-item');

    switch (dat.type) {
        case 'bool':
            createSettingsBoolElement(dat, _elem, _labelName, _labelDescription);
            break;
        case 'password':
            createSettingsPasswordElement(dat, _elem, _labelName, _labelDescription);
            break;
        case 'url':
            createSettingsUrlElement(dat, _elem, _labelName, _labelDescription);
            break;
        case 'number':
            createSettingsNumberElement(dat, _elem, _labelName, _labelDescription);
            break;
        case 'button':
            createSettingsButtonElement(dat, _elem, _labelName, _labelDescription);
            break;
        case 'color':
            createSettingsColorElement(dat, _elem);
            break;
        case 'select':
            createSettingsSelectElement(dat, _elem);
            break;
        case 'title':
            createSettingsTitleElement(dat, _elem, _labelName);
            break;
        case 'keywords':
            createSettingsKeywordsElement(dat, _elem, _labelName, _labelDescription, _inputPlaceholder);
            break;
        case 'categories':
            createSettingsCategoriesElement(dat, _elem, _labelName, _labelDescription);
            break;
    }

    return _elem;
}

/**
 * Creates a settings item with the list of the categories.
 *
 * The categories are read from the Vine pages (see getVineCategoryParents()) and
 * shown as checkboxes. The sub categories of a main category are loaded and shown
 * when the arrow of the main category is clicked, because Amazon shows them only
 * on the page of the main category.
 *
 * NOTE: Only the numbers of the selected categories are stored, the names are
 * read again for the display.
 *
 * @param {object} dat The definition of the setting
 * @param {Element} _elem The element of the setting
 * @param {string} _labelName The name of the setting
 * @param {string} _labelDescription The description of the setting
 */
function createSettingsCategoriesElement(dat, _elem, _labelName, _labelDescription) {
    const _elem_item_left = createSettingsItemLeft();
    // NOTE: The item is as high as the list, the other items have a fixed height.
    _elem.classList.add('ave-settings-item-tall');

    const _error = document.createElement('div');
    _error.classList.add('ave-category-error');
    _error.style.display = 'none';
    _error.innerText = translate('settings', 'categoriesError', 'Die Kategorien konnten nicht geladen werden.');

    const _list = document.createElement('div');
    _list.classList.add('ave-category-list');
    _list.innerText = translate('settings', 'categoriesLoading', 'Kategorien werden geladen ...');

    _elem_item_left.appendChild(_list);
    _elem_item_left.appendChild(_error);
    _elem.appendChild(_elem_item_left);
    _elem.appendChild(createSettingsItemRight(_labelName, _labelDescription));

    // The list is built after the element was created, because the pages of the
    // categories have to be read for it.
    renderSettingsCategories(dat, _list)
        .then(() => {
            _list.style.display = _list.children.length > 0 ? 'block' : 'none';
            _error.style.display = _list.children.length > 0 ? 'none' : 'block';
        })
        .catch((error) => {
            console.error(`createSettingsCategoriesElement(): could not build the list: ${error}`);
            _list.style.display = 'none';
            _error.style.display = 'block';
        });
}

/**
 * Builds the list of the categories for the settings.
 *
 * @param {object} dat The definition of the setting
 * @param {Element} listElement The element that holds the list
 * @returns {Promise<void>} Resolves when the list is complete
 */
async function renderSettingsCategories(dat, listElement) {
    const _parents = await getVineCategoryParents();
    listElement.innerHTML = '';

    for (const _parent of _parents) {
        const _item = createSettingsCategoryRow(dat, _parent, false);
        listElement.appendChild(_item.row);
        listElement.appendChild(_item.children);

        // A main category with a selected sub category is opened right away, so
        // that the user sees the selected categories at once.
        if (hasSelectedSubCategory(dat, _parent.pn)) await toggleSettingsCategoryChildren(dat, _item, _parent);
    }

    // NOTE: The virtual category "Alle Produkte" stands at the end of the list. It
    // has no sub categories, so it gets no arrow (the empty element keeps the label
    // in line with the names of the other categories).
    const _allItems = createSettingsCategoryRow(
        dat,
        { name: translate('settings', 'turboScanAllItems', 'Alle Produkte'), count: null, pn: TURBO_SCAN_ALL_CATEGORY_ID, cn: '' },
        false
    );
    // NOTE: The arrow of the row is emptied instead of being replaced, so that the
    // label keeps its place (see toggleSettingsCategoryChildren(), it does nothing for
    // the virtual category).
    _allItems.toggle.innerText = '';
    _allItems.toggle.style.cursor = 'default';
    listElement.appendChild(_allItems.row);
}

/**
 * Creates one row of the list of the categories.
 *
 * @param {object} dat The definition of the setting
 * @param {object} category The category (name, number of products and ids)
 * @param {boolean} isSubCategory true for a sub category
 * @returns {{row: Element, toggle: Element, children: Element}} The elements of the row
 */
function createSettingsCategoryRow(dat, category, isSubCategory, parentSelected = false) {
    const _row = document.createElement('div');
    _row.classList.add('ave-category-row');

    let _toggle = null;
    let _children = null;
    if (!isSubCategory) {
        // NOTE: Only a main category gets the arrow. A sub category has no
        // placeholder for it, so that it is indented by the container only.
        _toggle = document.createElement('span');
        _toggle.classList.add('ave-category-toggle');
        // The element that holds the sub categories of this main category.
        _children = document.createElement('div');
        _children.classList.add('ave-category-children');
        _children.style.display = 'none';
        _toggle.innerText = '▸';
        _toggle.addEventListener('click', () => {
            toggleSettingsCategoryChildren(dat, { toggle: _toggle, children: _children }, category).catch((error) => {
                console.error(`createSettingsCategoryRow(): the sub categories could not be loaded: ${error}`);
            });
        });
        _row.appendChild(_toggle);
    }

    const _label = document.createElement('label');
    const _checkbox = document.createElement('input');
    _checkbox.type = 'checkbox';
    _checkbox.value = getCategoryId(category);
    // A sub category is selected as well when its main category is selected: the
    // main category covers all of its sub categories.
    _checkbox.checked = (isSubCategory && parentSelected) || isCategorySelected(dat, getCategoryId(category));
    // NOTE: As long as the main category is selected, the sub categories can not
    // be changed, because the main category covers them anyway.
    _checkbox.disabled = isSubCategory && parentSelected;
    _checkbox.addEventListener('change', () => {
        setCategorySelected(dat, getCategoryId(category), _checkbox.checked);
        if (!isSubCategory) updateSettingsCategoryChildren(dat, { children: _children }, category, _checkbox.checked);
    });
    _label.appendChild(_checkbox);

    const _text = document.createElement('span');
    _text.innerText = category.count === null ? category.name : `${category.name} (${category.count})`;
    _label.appendChild(_text);
    _row.appendChild(_label);

    return { row: _row, toggle: _toggle, children: _children };
}

/**
 * Opens or closes the sub categories of a main category.
 *
 * The sub categories are loaded when they are opened the first time, because
 * Amazon shows them only on the page of the main category.
 *
 * @param {object} dat The definition of the setting
 * @param {object} item The elements of the row (toggle and children)
 * @param {object} category The main category
 * @returns {Promise<void>} Resolves when the sub categories are shown or hidden
 */
async function toggleSettingsCategoryChildren(dat, item, category) {
    // NOTE: The virtual category "Alle Produkte" has no sub categories.
    if (category.pn === TURBO_SCAN_ALL_CATEGORY_ID) return;

    if (item.children.style.display === 'block') {
        item.children.style.display = 'none';
        item.toggle.innerText = '▸';
        return;
    }

    if (item.children.children.length === 0) {
        const _subCategories = await getVineCategoryChildren(category.pn);
        const _parentSelected = isCategorySelected(dat, getCategoryId(category));
        for (const _subCategory of _subCategories) {
            item.children.appendChild(createSettingsCategoryRow(dat, _subCategory, true, _parentSelected).row);
        }
    }

    item.children.style.display = 'block';
    item.toggle.innerText = '▾';
}

/**
 * Sets the state of the checkboxes of the sub categories of a main category.
 *
 * It is called when the checkbox of the main category is changed, so that all of
 * its sub categories are selected (or not selected) as well.
 *
 * @param {object} dat The definition of the setting
 * @param {object} item The elements of the row of the main category
 * @param {object} category The main category
 * @param {boolean} selected true if the main category is selected
 */
function updateSettingsCategoryChildren(dat, item, category, selected) {
    if (!item.children || !item.children.children) return;

    for (const _row of item.children.children) {
        const _checkbox = findSettingsCategoryCheckbox(_row);
        if (!_checkbox) continue;
        _checkbox.disabled = selected;
        // A sub category is checked as well when it is selected on its own.
        _checkbox.checked = selected || isCategorySelected(dat, _checkbox.value);
    }

    if (SETTINGS.DebugLevel > 1) console.log(`updateSettingsCategoryChildren(): ${category.pn} is selected: ${selected}`);
}

/**
 * Returns the checkbox of a row of the list of the categories.
 *
 * @param {Element} row The row of the list
 * @returns {HTMLInputElement|null} The checkbox, or null if the row has none
 */
function findSettingsCategoryCheckbox(row) {
    if (!row || !row.children || row.children.length === 0) return null;
    // The label is the last child of the row (the arrow is the first one).
    const _label = row.children[row.children.length - 1];
    if (!_label || !_label.children) return null;
    for (const _child of _label.children) {
        if (_child.tagName === 'INPUT') return _child;
    }
    return null;
}

/**
 * Returns the id of a category, which is the value that is stored.
 *
 * @param {object} category The category
 * @returns {string} "pn" for a main category and "pn/cn" for a sub category
 */
function getCategoryId(category) {
    return category.cn ? `${category.pn}/${category.cn}` : category.pn;
}

/**
 * Checks if a category is selected in the settings.
 *
 * @param {object} dat The definition of the setting
 * @param {string} id The id of the category
 * @returns {boolean} true if it is selected
 */
function isCategorySelected(dat, id) {
    return Array.isArray(SETTINGS[dat.key]) && SETTINGS[dat.key].includes(id);
}

/**
 * Checks if a sub category of a main category is selected in the settings.
 *
 * @param {object} dat The definition of the setting
 * @param {string} pn The number of the main category
 * @returns {boolean} true if one of its sub categories is selected
 */
function hasSelectedSubCategory(dat, pn) {
    if (!Array.isArray(SETTINGS[dat.key])) return false;
    return SETTINGS[dat.key].some((entry) => entry.startsWith(`${pn}/`));
}

/**
 * Adds a category to the selected categories or removes it.
 *
 * @param {object} dat The definition of the setting
 * @param {string} id The id of the category
 * @param {boolean} selected true to add the category, false to remove it
 */
function setCategorySelected(dat, id, selected) {
    const _stored = Array.isArray(SETTINGS[dat.key]) ? SETTINGS[dat.key] : [];
    let _selected;

    if (selected) {
        // NOTE: A main category covers all of its sub categories, so the sub
        // categories of this main category are removed from the list. They would
        // load the same products a second time.
        _selected = id.includes('/') ? _stored : _stored.filter((entry) => !entry.startsWith(`${id}/`));
        if (!_selected.includes(id)) _selected.push(id);
    } else {
        _selected = _stored.filter((entry) => entry !== id);
    }

    SETTINGS[dat.key] = _selected;
    SETTINGS.save();
}

/**
 * Creates one row of the table that lists the keywords of a setting.
 *
 * @param {object} dat The definition of the setting
 * @param {number} index The index of the keyword in the list
 * @param {string} entry The keyword
 * @returns {Element} The created row
 */
function createSettingsKeywordsTableElement(dat, index, entry) {
    const _tableRow = document.createElement('tr');
    _tableRow.setAttribute('index', index);
    const _tableRow_td_keyword = document.createElement('td');
    _tableRow_td_keyword.innerText = entry;

    // The first cell holds the button that changes the keyword.
    const _tableRow_td_edit = document.createElement('td');
    const _tableRow_td_edit_button = document.createElement('button');
    _tableRow_td_edit_button.innerHTML = `<i class="ave-icon-edit">&#x270E;</i>`;
    _tableRow_td_edit_button.setAttribute('ave-data-keyword', entry);
    _tableRow_td_edit_button.addEventListener('click', () => {
        editSettingsKeywordsTableElement(dat, index, entry, _tableRow_td_keyword);
    });
    _tableRow_td_edit.appendChild(_tableRow_td_edit_button);

    // The second cell holds the button that deletes the keyword.
    const _tableRow_td_delete = document.createElement('td');
    const _tableRow_td_delete_button = document.createElement('button');
    _tableRow_td_delete_button.innerHTML = `<i class="a-icon a-icon-close"></i>`;
    _tableRow_td_delete_button.setAttribute('ave-data-keyword', entry);
    _tableRow_td_delete_button.addEventListener('click', (elm, ev) => {
        SETTINGS[dat.key].splice(index, 1);
        SETTINGS.save();
        const _table = document.getElementById(dat.key);
        _table.innerHTML = '';
        for (let i = 0; i < SETTINGS[dat.key].length; i++) {
            _table.appendChild(createSettingsKeywordsTableElement(dat, i, SETTINGS[dat.key][i]));
        }
    });
    _tableRow_td_delete.appendChild(_tableRow_td_delete_button);

    _tableRow.appendChild(_tableRow_td_edit);
    _tableRow.appendChild(_tableRow_td_delete);
    _tableRow.appendChild(_tableRow_td_keyword);
    return _tableRow;
}

/**
 * Replaces the keyword of a row of the keyword list with an input, so that the
 * keyword can be changed without deleting it and typing it again.
 *
 * Enter and a click outside the input store the keyword, Escape cancels the
 * change. The keyword is prepared like a keyword that is typed into the textarea
 * of the setting: the abbreviations of the conditions are replaced by the full
 * words and the name of a category is completed (see
 * aveExpandKeywordAbbreviations() and aveExpandCategoryNames()). An empty
 * keyword and a keyword that is already in the list are removed, so that the
 * list has no empty and no doubled entries.
 *
 * @param {object} dat The definition of the setting
 * @param {number} index The index of the keyword in the list
 * @param {string} entry The keyword that is changed
 * @param {Element} cell The cell of the row that shows the keyword
 */
function editSettingsKeywordsTableElement(dat, index, entry, cell) {
    const _input = document.createElement('input');
    _input.setAttribute('type', 'text');
    _input.classList.add('ave-keyword-edit');
    _input.value = entry;
    let _done = false;

    const _store = async () => {
        if (_done) return;
        _done = true;
        let _key = _input.value.trim();
        if (_key.length > 0) {
            _key = aveExpandKeywordAbbreviations(_key);
            // NOTE: The names of the categories are only loaded if the keyword
            // really has a condition for a category (see the textarea of the
            // setting).
            const _hasCategory = [..._key.matchAll(/\b([a-z]+)\s*[=!<>]/gi)].some((match) => aveIsConditionWord(match[1], 'category'));
            if (_hasCategory) _key = aveExpandCategoryNames(_key, await aveGetCategoryNames());
        }
        if (_key.length === 0 || SETTINGS[dat.key].some((_entry, _index) => _index !== index && _entry === _key)) {
            SETTINGS[dat.key].splice(index, 1);
        } else {
            SETTINGS[dat.key][index] = _key;
        }
        SETTINGS.save();
        updateSettingsKeywordsList(dat);
    };

    _input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            _store();
        } else if (event.key === 'Escape') {
            event.preventDefault();
            _done = true;
            updateSettingsKeywordsList(dat);
        }
    });
    // NOTE: A click outside the input stores the keyword as well, like the
    // textarea of the setting does it.
    _input.addEventListener('blur', () => _store());

    cell.innerText = '';
    cell.appendChild(_input);
    _input.focus();
    _input.select();
}

/**
 * Converts one channel of a colour into its hexadecimal representation.
 * @param {number} c The value of the channel (0-255)
 * @returns {string} The hexadecimal value with two digits
 */
function componentToHex(c) {
    const _c = Math.min(c, 255);
    const _hex = _c.toString(16);
    return _hex.length == 1 ? '0' + _hex : _hex;
}

/**
 * Converts an RGB colour into its hexadecimal representation.
 * @param {number} r The red channel (0-255)
 * @param {number} g The green channel (0-255)
 * @param {number} b The blue channel (0-255)
 * @returns {string} The hexadecimal colour
 */
function rgbToHex(r, g, b) {
    return '#' + componentToHex(r) + componentToHex(g) + componentToHex(b);
}

/**
 * Converts an RGBA colour into its hexadecimal representation.
 * @param {number} r The red channel (0-255)
 * @param {number} g The green channel (0-255)
 * @param {number} b The blue channel (0-255)
 * @param {number} a The alpha channel (0-255)
 * @returns {string} The hexadecimal colour
 */
function rgbaToHex(r, g, b, a) {
    return '#' + componentToHex(a) + componentToHex(r) + componentToHex(g) + componentToHex(b);
}

/**
 * Converts a colour of any format into its hexadecimal representation.
 * @param {string|number} color The colour, e.g. "rgb(255, 0, 0)"
 * @returns {string} The hexadecimal colour
 */
function colorToHex(color) {
    const _color = color.replace(/\s/g, ''); // Remove all spaces
    let _cache;

    if (_color == 'white') {
        return '#ffffff';
    } else if (_color == 'black') {
        return '#000000';
    } else if ((_cache = /rgb\(([\d]+),([\d]+),([\d]+)\)/.exec(_color))) {
        // rgb(0,0,0)
        return rgbToHex(_cache[1], _cache[2], _cache[3]);
    } else if ((_cache = /rgba\(([\d]+),([\d]+),([\d]+),([\d]+|[\d]*.[\d]+)\)/.exec(_color))) {
        // rgba(0,0,0,0)
        return rgbaToHex(_cache[1], _cache[2], _cache[3], _cache[4]);
    } else if (/#[0-9a-fA-F]{6}|[0-9a-fA-F]{8}$/.exec(_color)) {
        // #000000
        return _color;
    }
}

unsafeWindow.ave.colorToHex = colorToHex;

/**
 * Adds the symbol that shows the cleaning state of the database to the page.
 * @returns {Element} The created symbol
 */
function addDBCleaningSymbol() {
    const _cleaningDiv = document.createElement('div');
    _cleaningDiv.style.width = '25px';
    _cleaningDiv.style.height = '25px';
    // _cleaningDiv.style.position = 'absolute';
    _cleaningDiv.style.position = 'fixed';
    _cleaningDiv.style.zIndex = '9999';
    _cleaningDiv.style.left = '10px';
    _cleaningDiv.style.bottom = '35px';

    _cleaningDiv.innerHTML = `
    <style>
    .ave-db {
    }
    .ave-cleaning {
      transform: translate(35%, -140%) scale(0.7);
    }
    .ave-cleaning svg {
      animation: rotate 2s linear infinite;
    }
    @keyframes rotate {
      0% {
        transform: translateX(-100%);
      }
      50% {
        transform: translateX(0);
      }
      100% {
        transform: translateX(-100%);
      }
    }
    </style>
    <div id="dbVector" class="ave-db"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <path d="M20 18C20 20.2091 16.4183 22 12 22C7.58172 22 4 20.2091 4 18V13.974C4.50221 14.5906 5.21495 15.1029 6.00774 15.4992C7.58004 16.2854 9.69967 16.75 12 16.75C14.3003 16.75 16.42 16.2854 17.9923 15.4992C18.7851 15.1029 19.4978 14.5906 20 13.974V18Z" fill="#1C274C"></path> <path d="M12 10.75C14.3003 10.75 16.42 10.2854 17.9923 9.49925C18.7851 9.10285 19.4978 8.59059 20 7.97397V12C20 12.5 18.2143 13.5911 17.3214 14.1576C15.9983 14.8192 14.118 15.25 12 15.25C9.88205 15.25 8.00168 14.8192 6.67856 14.1576C5.5 13.5683 4 12.5 4 12V7.97397C4.50221 8.59059 5.21495 9.10285 6.00774 9.49925C7.58004 10.2854 9.69967 10.75 12 10.75Z" fill="#1C274C"></path> <path d="M17.3214 8.15761C15.9983 8.81917 14.118 9.25 12 9.25C9.88205 9.25 8.00168 8.81917 6.67856 8.15761C6.16384 7.95596 5.00637 7.31492 4.2015 6.27935C4.06454 6.10313 4.00576 5.87853 4.03988 5.65798C4.06283 5.50969 4.0948 5.35695 4.13578 5.26226C4.82815 3.40554 8.0858 2 12 2C15.9142 2 19.1718 3.40554 19.8642 5.26226C19.9052 5.35695 19.9372 5.50969 19.9601 5.65798C19.9942 5.87853 19.9355 6.10313 19.7985 6.27935C18.9936 7.31492 17.8362 7.95596 17.3214 8.15761Z" fill="#1C274C"></path> </g></svg></div>
    <div id="loadingVector" class="ave-cleaning"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <path d="M11 6C13.7614 6 16 8.23858 16 11M16.6588 16.6549L21 21M19 11C19 15.4183 15.4183 19 11 19C6.58172 19 3 15.4183 3 11C3 6.58172 6.58172 3 11 3C15.4183 3 19 6.58172 19 11Z" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path> </g></svg></div>
    `;
    //Vector used
    //Vector DB: https://www.svgrepo.com/svg/525311/database
    //Vector Lupe: https://www.svgrepo.com/svg/532552/search-alt-2
    document.body.appendChild(_cleaningDiv);
    return _cleaningDiv;
}

/**
 * Adds the symbol that shows the loading state of the database to the page.
 * @returns {Element} The created symbol
 */
function addDBLoadingSymbol() {
    const _loadingDiv = document.createElement('div');
    _loadingDiv.style.width = '25px';
    _loadingDiv.style.height = '25px';
    // _loadingDiv.style.position = 'absolute';
    _loadingDiv.style.position = 'fixed';
    _loadingDiv.style.zIndex = '9999';
    _loadingDiv.style.left = '10px';
    _loadingDiv.style.bottom = '35px';

    _loadingDiv.innerHTML = `
    <style>
    .ave-db {
    }
    .ave-loading {
      transform: translate(35%, -140%) scale(0.7);
    }
    .ave-loading svg {
      animation: rotate 1s linear infinite;
    }
    @keyframes rotate {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(360deg);
      }
    }
    </style>
    <div id="dbVector" class="ave-db"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <path d="M20 18C20 20.2091 16.4183 22 12 22C7.58172 22 4 20.2091 4 18V13.974C4.50221 14.5906 5.21495 15.1029 6.00774 15.4992C7.58004 16.2854 9.69967 16.75 12 16.75C14.3003 16.75 16.42 16.2854 17.9923 15.4992C18.7851 15.1029 19.4978 14.5906 20 13.974V18Z" fill="#1C274C"></path> <path d="M12 10.75C14.3003 10.75 16.42 10.2854 17.9923 9.49925C18.7851 9.10285 19.4978 8.59059 20 7.97397V12C20 12.5 18.2143 13.5911 17.3214 14.1576C15.9983 14.8192 14.118 15.25 12 15.25C9.88205 15.25 8.00168 14.8192 6.67856 14.1576C5.5 13.5683 4 12.5 4 12V7.97397C4.50221 8.59059 5.21495 9.10285 6.00774 9.49925C7.58004 10.2854 9.69967 10.75 12 10.75Z" fill="#1C274C"></path> <path d="M17.3214 8.15761C15.9983 8.81917 14.118 9.25 12 9.25C9.88205 9.25 8.00168 8.81917 6.67856 8.15761C6.16384 7.95596 5.00637 7.31492 4.2015 6.27935C4.06454 6.10313 4.00576 5.87853 4.03988 5.65798C4.06283 5.50969 4.0948 5.35695 4.13578 5.26226C4.82815 3.40554 8.0858 2 12 2C15.9142 2 19.1718 3.40554 19.8642 5.26226C19.9052 5.35695 19.9372 5.50969 19.9601 5.65798C19.9942 5.87853 19.9355 6.10313 19.7985 6.27935C18.9936 7.31492 17.8362 7.95596 17.3214 8.15761Z" fill="#1C274C"></path> </g></svg></div>
    <div id="loadingVector" class="ave-loading"><svg viewBox="-0.8 -0.8 17.60 17.60" xmlns="http://www.w3.org/2000/svg" fill="none" class="hds-flight-icon--animation-loading" stroke="#000000" stroke-width="0.8"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <g fill="#000000" fill-rule="evenodd" clip-rule="evenodd"> <path d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM0 8a8 8 0 1116 0A8 8 0 010 8z" opacity=".2"></path> <path d="M7.25.75A.75.75 0 018 0a8 8 0 018 8 .75.75 0 01-1.5 0A6.5 6.5 0 008 1.5a.75.75 0 01-.75-.75z"></path> </g> </g></svg></div>
    `;
    //Vector used
    //Vector DB: https://www.svgrepo.com/svg/525311/database
    //Vector Loading: https://www.svgrepo.com/svg/448500/loading
    document.body.appendChild(_loadingDiv);
    return _loadingDiv;
}

/**
 * Adds the symbol that shows the loading state of a scan to the page.
 * @returns {Element} The created symbol
 */
function addLoadingSymbol() {
    const _loadingDiv = document.createElement('div');
    _loadingDiv.style.width = '25px';
    _loadingDiv.style.height = '25px';
    // _loadingDiv.style.position = 'absolute';
    _loadingDiv.style.position = 'fixed';
    _loadingDiv.style.zIndex = '9999';
    _loadingDiv.style.left = '10px';
    _loadingDiv.style.bottom = '35px';

    _loadingDiv.innerHTML = `
    <style>
    .ave-db {
    }
    .ave-loading {

    }
    .ave-loading svg {
      animation: rotate 2s linear infinite;
    }
    @keyframes rotate {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(-360deg);
      }
    }
    </style>
    <div id="loadingVector" class="ave-loading"><svg fill="none" viewBox="0 0 24 24" id="update-alt" data-name="Line Color" xmlns="http://www.w3.org/2000/svg" class="icon line-color"><path id="primary" d="M5.07,8A8,8,0,0,1,20,12" style="fill: none; stroke: rgb(0, 0, 0); stroke-linecap: round; stroke-linejoin: round; stroke-width: 2;"></path><path id="primary-2" data-name="primary" d="M18.93,16A8,8,0,0,1,4,12" style="fill: none; stroke: rgb(0, 0, 0); stroke-linecap: round; stroke-linejoin: round; stroke-width: 2;"></path><polyline id="secondary" points="5 3 5 8 10 8" style="fill: none; stroke: rgb(44, 169, 188); stroke-linecap: round; stroke-linejoin: round; stroke-width: 2;"></polyline><polyline id="secondary-2" data-name="secondary" points="19 21 19 16 14 16" style="fill: none; stroke: rgb(44, 169, 188); stroke-linecap: round; stroke-linejoin: round; stroke-width: 2;"></polyline></svg></div>
    `;
    //Vector used
    //Vector DB: https://www.svgrepo.com/svg/525311/database
    //Vector Loading: https://www.svgrepo.com/svg/448500/loading
    document.body.appendChild(_loadingDiv);
    return _loadingDiv;
}

/**
 * Reads the pagination of a page of the Vine site.
 *
 * @param {Document|Element} localDocument The document of the page
 * @returns {object|undefined} The href of the last page and the number of the
 *                               last page, or undefined if the page has no
 *                               pagination
 */
function getPageinationData(localDocument = document) {
    if (SETTINGS.DebugLevel > 10) console.log('Called getPageinationData()');
    const _ret = new Object();
    const _paginationContainer = localDocument.querySelector('.a-pagination');
    if (!_paginationContainer) return;
    if (!_paginationContainer.lastChild) return;

    let _currChild = _paginationContainer.lastChild;

    while ((!_ret.href || !_ret.maxPage) && _currChild) {
        const _curr = _currChild.firstChild;

        if (_curr && typeof _curr.hasAttribute === 'function') {
            if (_curr.hasAttribute('href')) _ret.href = _curr.getAttribute('href').replace(/=[0-9]+/, '=');
            if (parseInt(_curr.text)) _ret.maxPage = parseInt(_curr.text);
        }
        _currChild = _currChild.previousSibling;
    }
    return _ret;
}

/**
 * Cleans up and fixes a single entry of the database.
 *
 * @param {Product} _currEntry The entry to check
 * @param {object} _limits The cleanup limits of the current run
 * @returns {Promise<string>} Resolves with "deleted" or "updated", or with an
 *                           empty string if nothing was written.
 */
async function cleanUpDatabaseEntry(_currEntry, _limits) {
    const { vendorCleanupDate, normalCleanupDate, secondsBeforeCleanup, currentTimeStamp } = _limits;
    let _needUpdate = false;
    if (SETTINGS.DebugLevel > 10) console.log(`cleanUpDatabase() - Checking Entry ${_currEntry.id} `);

    // Checking Product Vars
    if (!_currEntry.ts_firstSeen) {
        _currEntry.ts_firstSeen = unixTimeStamp() - Math.round(Math.random() * (SECONDS_PER_WEEK / 2));
        _needUpdate = true;
        if (SETTINGS.DebugLevel > 14) console.log(`cleanUpDatabase() - Entry ${_currEntry.id} had no valid firstseen timestamp. fixed`);
    }

    if (!_currEntry.ts_lastSeen) {
        _currEntry.ts_lastSeen = _currEntry.ts_firstSeen + SECONDS_PER_DAY;
        _needUpdate = true;
        if (SETTINGS.DebugLevel > 14) console.log(`cleanUpDatabase() - Entry ${_currEntry.id} had no valid lastseen timestamp. fixed`);
    }

    let _notSeenCounter = _currEntry.notSeenCounter;
    if (_currEntry.data_recommendation_type == 'VENDOR_TARGETED' && _currEntry.ts_lastSeen < vendorCleanupDate) {
        // If PotLuck start revoving after 1 day
        _notSeenCounter++;
        if (SETTINGS.DebugLevel > 14)
            console.log(`cleanUpDatabase() - Entry ${_currEntry.id} increased notSeenCounter to ${_notSeenCounter}`);
    } else if (_currEntry.ts_lastSeen < normalCleanupDate) {
        // Normal Product Start Removing after 1 week
        _notSeenCounter++;
        if (SETTINGS.DebugLevel > 14)
            console.log(`cleanUpDatabase() - Entry ${_currEntry.id} increased notSeenCounter to ${_notSeenCounter}`);
    }

    if (_currEntry.notSeenCounter != _notSeenCounter) {
        if (SETTINGS.DebugLevel > 14)
            console.log(
                `cleanUpDatabase() - Entry ${_currEntry.id} update notSeenCounter from ${_currEntry.notSeenCounter} to ${_notSeenCounter}`
            );
        _currEntry.notSeenCounter = _notSeenCounter;
        _needUpdate = true;
    }

    const _hasToBeRemoved =
        ((_currEntry.notSeenCounter > 0 && currentTimeStamp - _currEntry.ts_lastSeen >= secondsBeforeCleanup) || _currEntry.forceRemove) &&
        (!_currEntry.isFav || SETTINGS.EnableCleanupFavorites);

    if (_hasToBeRemoved) {
        if (SETTINGS.DebugLevel > 10) console.log(`cleanUpDatabase() - Removing Entry ${_currEntry.id}`);
        await database.removeID(_currEntry.id);
        return 'deleted';
    }
    if (_needUpdate) {
        await database.update(_currEntry);
        return 'updated';
    }
    return '';
}

/**
 * Cleans up and fixes the entries of the database.
 *
 * @returns {Promise<boolean>} Resolves with true if the cleanup was successful
 *                              and with false if the database could not be read.
 */
async function cleanUpDatabase() {
    if (SETTINGS.DebugLevel > 10) console.log('Called cleanUpDatabase()');
    const _dbCleanIcon = addDBCleaningSymbol();

    try {
        const _prodArr = await database.getAll();
        const _prodArrLength = _prodArr.length;
        if (SETTINGS.DebugLevel > 10) console.log(`cleanUpDatabase() - Checking ${_prodArrLength} Entrys`);

        let _vendorCleanupDate = toUnixTimestamp(localStorage.getItem('AVE_CLEANUP_LAST_TIME') || 0);
        let _normalCleanupDate = _vendorCleanupDate;
        if (_vendorCleanupDate < unixTimeStamp() - SECONDS_PER_DAY) {
            // potluck removal starts at last cleanup time or after a day, whichever comes later
            _vendorCleanupDate = unixTimeStamp() - SECONDS_PER_DAY;
        }
        if (_normalCleanupDate < unixTimeStamp() - SECONDS_PER_WEEK) {
            // normal removal starts at last cleanup time or after 7 days, whichever comes later
            _normalCleanupDate = unixTimeStamp() - SECONDS_PER_WEEK;
        }

        const _limits = {
            vendorCleanupDate: _vendorCleanupDate,
            normalCleanupDate: _normalCleanupDate,
            secondsBeforeCleanup: SETTINGS.HoursBeforeCleanup * 3600,
            currentTimeStamp: unixTimeStamp()
        };

        const _results = await Promise.allSettled(
            _prodArr.map((_currEntry) =>
                cleanUpDatabaseEntry(_currEntry, _limits).catch((error) => {
                    // NOTE: A failed write must not stop the cleanup of the other entries.
                    console.error(`cleanUpDatabase(): could not process the entry ${_currEntry.id}: ${error}`);
                    return '';
                })
            )
        );

        const _updated = _results.filter((_r) => _r.value === 'updated').length;
        const _deleted = _results.filter((_r) => _r.value === 'deleted').length;

        if (SETTINGS.DebugLevel > 0)
            console.log(`Databasecleanup Finished: Entrys:${_prodArrLength} Updated:${_updated} Deleted:${_deleted}`);
        _dbCleanIcon.remove();
        // store current date
        localStorage.setItem('AVE_CLEANUP_LAST_TIME', Date.now());
        return true;
    } catch (error) {
        // The database could not be read. The symbol has to be removed anyway, otherwise
        // it would stay on the screen forever.
        console.error(`cleanUpDatabase(): could not read the database: ${error}`);
        _dbCleanIcon.remove();
        return false;
    }
}

unsafeWindow.ave.dbCleanup = cleanUpDatabase;

/**
 * Exports the whole database as a JSON file.
 */
function exportDatabase() {
    console.log('Create Database Dump...');

    database.getAll().then((db) => {
        try {
            console.log('Creating db export JSON as BLOB (uncompressed)');
            const dbBlob = new Blob([JSON.stringify(db, null, 4)], { type: 'application/json;charset=utf-8' });

            console.log('Emulating download file using saveAs script to export JSON file (uncompressed)');
            saveAs(dbBlob, 'AmazonVineExplorerDatabase.json');
        } catch (error) {
            console.log('Oops, there was an error exporting AVE user database');
            console.log(error);
        }
    });
}

/**
 * Opens a file selector dialog and imports a database from a JSON file.
 * @async
 * @returns {Promise<void>}
 */
/**
 * Imports a previously exported database and replaces the current one.
 * @returns {Promise<void>} Resolves when the import is done
 */
async function importDatabase() {
    return new Promise((resolve, reject) => {
        // Create an input element of type "file"
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = '.json';

        // Set up an event listener for when a file is selected
        fileInput.addEventListener('change', async (event) => {
            const file = event.target.files[0];

            if (file) {
                const enableBackgroundScan = SETTINGS.EnableBackgroundScan;
                SETTINGS.EnableBackgroundScan = false;
                if (backGroundScanTimeout) {
                    console.log('Stopping background scan');
                    clearTimeout(backGroundScanTimeout);
                    backGroundScanTimeout = null;
                }

                try {
                    const jsonData = await readFile(file);
                    database
                        .import(jsonData)
                        .then(() => {
                            console.log('Data imported successfully.');
                            alert('Data imported successfully');
                            resolve();
                        })
                        .catch((error) => {
                            console.error('Error importing data:', error);
                            alert(`Error importing data: ${error}`);
                            reject(error);
                        })
                        .finally(() => {
                            SETTINGS.EnableBackgroundScan = enableBackgroundScan;
                            BackGroundScanIsRunning = false;
                            localStorage.setItem('AVE_BACKGROUND_SCAN_LAST_TIME', 0);
                            localStorage.setItem('AVE_BACKGROUND_SCAN_IS_RUNNING', false);
                            initBackgroundScan();
                        });
                } catch (error) {
                    SETTINGS.EnableBackgroundScan = enableBackgroundScan;
                    console.error('Error importing data:', error);
                    alert(`Error importing data: ${error}`);
                    reject(error);
                }
            }
        });

        // Trigger a click event to open the file selector dialog
        fileInput.click();
    });
}

unsafeWindow.ave.importDB = importDatabase;

/**
 * Reads the content of a file as text.
 * @param {File} file - The file to read.
 * @returns {Promise<string>} - A Promise that resolves to the file content as a string.
 */
/**
 * Reads a file that the user selected and returns its content.
 * @param {File} file The selected file
 * @returns {Promise<string>} The content of the file
 */
function readFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (event) => {
            try {
                resolve(JSON.parse(event.target.result));
            } catch (error) {
                reject(error);
            }
        };

        reader.onerror = (error) => {
            reject(error);
        };

        reader.readAsText(file);
    });
}

/**
 * Stops a running background scan.
 * Is used when this tab is not the master session (anymore).
 */
function stopBackgroundScan() {
    if (!BackGroundScanIsRunning) return;
    console.warn('stopBackgroundScan(): stopping the background scan');
    BackGroundScanIsRunning = false;
    if (backGroundScanTimeout) {
        clearTimeout(backGroundScanTimeout);
        backGroundScanTimeout = null;
    }
    // A running scan can leave its iframe behind, e.g. if the scan is stopped
    // while a page is loaded. The iframe holds the whole page in memory.
    removeScanIframe(document.getElementById('ave-iframe-backgroundloader'));
}

/**
 * The shared state of the background scan.
 *
 * The state outlives a single iteration of the scan loop, because the loop is
 * restarted with a delay after every scanned page.
 *
 * @typedef {object} BackgroundScanState
 * @property {boolean} loopIsWorking True while a page is being scanned
 * @property {number} stage The stage of the scan (0 - 4)
 * @property {number} subStage The current page inside the current stage
 * @property {number} pageMax The number of pages of the current queue
 * @property {string[]} stageZeroSites The queues that belong to the first stage
 */

/**
 * The values of a single iteration of the background scan loop.
 *
 * @typedef {object} BackgroundScanIteration
 * @property {number} startTime The start time of the iteration (performance.now)
 * @property {number} timeWaitingMS The milliseconds since the last finished scan
 * @property {number} timeWaitingMin The minutes since the last finished scan
 * @property {string} scannerName The name of the scanner for the screen text
 */

/**
 * Starts the background scan.
 *
 * The scan itself runs in a loop that is started with a delay and restarted
 * after every scanned page. The stages of the scan are handled by the
 * scanStage*() functions.
 */
function initBackgroundScan() {
    if (SETTINGS.DebugLevel > 10) console.log('Called initBackgroundScan()');
    if (BackGroundScanIsRunning) {
        console.warn('initBackgroundScan(): Backgroundscan is already running => Exit');
        return;
    }
    // NOTE: The loop of the scan runs the turbo scan as well, so it is started
    // when one of the two scans is switched on.
    if (!SETTINGS.EnableBackgroundScan && SETTINGS.EnableTurboScan !== true) {
        console.warn('initBackgroundScan(): the background scans are disabled => Exit');
        return;
    }
    if (!AVE_IS_THIS_SESSION_MASTER) {
        console.warn('initBackgroundScan(): This Instance is not the Master Session! => don´t start BackgroundScan');
        return;
    }
    BackGroundScanIsRunning = true;
    const _baseUrl = aveGetVineBaseUrl();
    // NOTE: Without a base URL the pages of the scan cannot be loaded, the scan is stopped.
    if (!_baseUrl) {
        console.warn('initBackgroundScan(): no Vine URL found => Exit');
        BackGroundScanIsRunning = false;
        return;
    }

    showBackgroundScanScreen('Start Background Scanner');

    const _state = {
        loopIsWorking: false,
        stage: 0,
        subStage: 0,
        pageMax: 0,
        stageZeroSites: []
    };

    const _paginationWaitLoop = setInterval(() => {
        const _maxPage = localStorage.getItem('AVE_BACKGROUND_SCAN_PAGE_MAX') || 100;
        if (_maxPage) {
            clearInterval(_paginationWaitLoop);
            if (SETTINGS.DebugLevel > 10) console.log('initBackgroundScan(): pagination WaitLoop');

            initBackgroundScanStorage(_maxPage);

            _state.stageZeroSites = getBackgroundScanStageZeroSites();
            _state.pageMax = parseInt(localStorage.getItem('AVE_BACKGROUND_SCAN_PAGE_MAX')) || 0;

            // The loop waits itself before every step, so it is started directly.
            scanLoop(_baseUrl, _state);
        }
    }, 250); //scan every 250ms
}

/**
 * Writes the initial values of the background scan to the local storage.
 * A running scan is not reset, so that a reload continues where it stopped.
 *
 * @param {string|number} maxPage The maximum number of pages of the scan
 */
function initBackgroundScanStorage(maxPage) {
    if (localStorage.getItem('AVE_BACKGROUND_SCAN_IS_RUNNING') == 'true') return;
    if (SETTINGS.DebugLevel > 10) console.log('initBackgroundScan(): init localStorage Variables');
    localStorage.setItem('AVE_BACKGROUND_SCAN_PAGE_MAX', maxPage);
    localStorage.setItem('AVE_BACKGROUND_SCAN_IS_RUNNING', true);
    localStorage.setItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT', 0);
    localStorage.setItem('AVE_BACKGROUND_SCAN_STAGE', 0);
    localStorage.setItem('AVE_FAST_SCAN_IS_RUNNING', false);
}

/**
 * The queues that belong to the first stage of the background scan.
 * The last chance queue does not exist in Germany.
 *
 * @returns {string[]} The queues of the first stage
 */
function getBackgroundScanStageZeroSites() {
    switch (getCountry()) {
        case 'DE':
            return ['queue=potluck'];
        default:
            return ['queue=potluck', 'queue=last_chance'];
    }
}

/**
 * The endless loop of the scans.
 *
 * Every iteration waits the configured time and then makes exactly one step.
 * The steps are ordered by their priority. An exception of one step does not
 * stop the loop, the next iteration is made instead.
 *
 * NOTE: The loop stops when BackGroundScanIsRunning is set to false (e.g. when
 * the master role is lost) or when the generation changed (e.g. when the scan
 * was restarted after an import of the database).
 *
 * @param {string} baseUrl The base url of the Vine pages
 * @param {BackgroundScanState} state The state of the scan
 */
async function scanLoop(baseUrl, state) {
    const _generation = ++ScanLoopGeneration;
    if (SETTINGS.DebugLevel > 10) console.log(`scanLoop(): started with the generation ${_generation}`);

    while (BackGroundScanIsRunning && _generation === ScanLoopGeneration) {
        // NOTE: A restart of the scan (see restartBackgroundScan()) makes the next
        // step at once instead of waiting for the delay.
        await delay(scanStepImmediately ? 0 : getScanDelay());
        scanStepImmediately = false;

        if (!BackGroundScanIsRunning || _generation !== ScanLoopGeneration) break;

        // NOTE: The list of the categories has priority: the steps wait while it is
        // loaded, so that no two pages are loaded at the same time.
        if (CategoryListIsLoading) continue;

        try {
            // The steps are made in the order of their priority: the turbo scan is
            // time critical, the background scan is the normal case.
            if (isTurboScanDue()) await scanStepTurbo();
            else if (SETTINGS.EnableBackgroundScan !== false) await scanStepBackground(baseUrl, state);
        } catch (error) {
            // NOTE: The loop has to continue, whatever a step does.
            const _reason = error?.message || error || 'unknown error';
            console.error(`scanLoop(): the step failed: ${_reason}`);
        }
    }

    if (SETTINGS.DebugLevel > 10) console.log(`scanLoop(): stopped (generation ${_generation})`);
}

/**
 * The time in seconds after which the list of the categories is read again.
 *
 * NOTE: The list of the categories is loaded from the Vine pages. The sub
 * categories of a main category are only on its own page, so they are loaded
 * when they are needed (see getVineCategoryChildren()). The result is kept in
 * the local storage, so that the requests are only made once a day.
 */
const CATEGORY_CACHE_MAX_AGE_SECONDS = 24 * 60 * 60;

/**
 * The interval in seconds that checks if the stored categories are stale.
 */
const CATEGORY_LOAD_CHECK_INTERVAL_SECONDS = 30 * 60;

/**
 * The age of the flag of a running load in seconds. An older flag belongs to a tab
 * that was closed while it loaded the categories, so it does not block the loading.
 */
const CATEGORY_LOAD_MAX_AGE_SECONDS = 5 * 60;

/**
 * True while this tab loads the list of the categories.
 *
 * NOTE: The steps of the scan wait while it is true (see scanLoop()), so that no two
 * pages are loaded at the same time. The flag is only in the memory, so that the
 * scan does not have to read the local storage for every step (that would change the
 * order of the accesses).
 */
let CategoryListIsLoading = false;

/**
 * Reads the category nodes of a page.
 *
 * A node is an element with the given class ("parent-node" for a main category
 * and "child-node" for a sub category). It holds the name and the number of the
 * products in its text, e.g. "Garten (1249)", and a link with the number of the
 * category (pn for a main category, pn and cn for a sub category).
 *
 * NOTE: The elements that AVE adds to the same container (the buttons of the
 * side bar) have no link and are skipped.
 *
 * @param {Document} doc The document of the page
 * @param {string} className The class of the nodes
 * @returns {object[]} The categories with name, number of products and ids
 */
function parseCategoryNodes(doc, className) {
    const _result = [];
    if (!doc || typeof doc.querySelectorAll !== 'function') return _result;

    const _nodes = doc.querySelectorAll(`#vvp-browse-nodes-container .${className}`);
    for (const _node of _nodes) {
        const _link = _node.querySelector('a[href*="pn="]');
        if (!_link) continue;

        const _href = _link.getAttribute('href') || '';
        const _pn = (_href.match(/[?&]pn=(\d+)/) || [])[1];
        const _cn = (_href.match(/[?&]cn=(\d+)/) || [])[1] || '';
        if (!_pn) continue;

        const _count = _node.textContent.trim().match(/^(.*?)\s*\((\d+)\)\s*$/);
        _result.push({
            name: _count ? _count[1].trim() : _link.textContent.trim(),
            count: _count ? Number(_count[2]) : null,
            pn: _pn,
            cn: _cn
        });
    }
    return _result;
}

/**
 * Reads the category tree of a page.
 *
 * The page always shows all main categories, but the sub categories only of the
 * main category that is selected.
 *
 * @param {Document} doc The document of the page
 * @returns {{parents: object[], children: object[]}} The categories of the page
 */
function parseCategoryTree(doc) {
    return {
        parents: parseCategoryNodes(doc, 'parent-node'),
        children: parseCategoryNodes(doc, 'child-node')
    };
}

/**
 * Returns the main categories of the Vine pages.
 *
 * They are read from the first page of "all items", which shows all of them.
 * The result is kept in the local storage, so that it does not have to be loaded
 * again for every opening of the settings (see CATEGORY_CACHE_MAX_AGE_SECONDS).
 * The stored list is used as well when the page cannot be read (e.g. on a page of
 * AVE, which removes the categories from the side bar).
 *
 * @param {boolean} [forceReload] true to read the list again in every case
 * @returns {Promise<object[]>} The main categories
 */
async function getVineCategoryParents(forceReload = false) {
    const _cached = readCategoryCache().parents;
    if (!forceReload && _cached && isCategoryCacheFresh(_cached)) return _cached.list;

    // NOTE: The categories of the current page are used when they are there. They
    // are always in the side bar before AVE replaces them (its own pages empty the
    // container), so no request is needed in that case.
    const _fromPage = parseCategoryTree(document).parents;
    if (_fromPage.length > 0) {
        writeCategoryCache('parents', _fromPage);
        return _fromPage;
    }

    try {
        const _baseUrl = aveGetVineBaseUrl();
        if (!_baseUrl) throw new Error('no Vine URL found');

        const _doc = await fetchCategoryPage(`${_baseUrl}?queue=all_items&pn=&cn=&page=1`);
        const _parents = parseCategoryTree(_doc).parents;
        if (_parents.length === 0) throw new Error('the page did not contain any category');

        writeCategoryCache('parents', _parents);
        return _parents;
    } catch (error) {
        const _reason = error?.message || error || 'unknown error';
        if (_cached) {
            console.warn(`getVineCategoryParents(): the categories could not be read (${_reason}), the stored list is used`);
            return _cached.list;
        }
        throw error;
    }
}

/**
 * Returns the sub categories of one main category.
 *
 * Amazon shows the sub categories only on the page of the main category, so this
 * needs one request. The result is kept in the local storage, so that a category
 * that was opened once is available at once when the settings are opened again.
 *
 * @param {string} pn The number of the main category
 * @param {boolean} [forceReload] true to read the list again in every case
 * @returns {Promise<object[]>} The sub categories
 */
async function getVineCategoryChildren(pn, forceReload = false) {
    const _cached = readCategoryCache().children[pn];
    if (!forceReload && _cached && isCategoryCacheFresh(_cached)) return _cached.list;

    // NOTE: A page of a category shows its sub categories. When the page of this
    // category is open, they are used without a request.
    if (getSelectedCategoryPn(document) === pn) {
        const _fromPage = parseCategoryTree(document).children;
        if (_fromPage.length > 0) {
            writeCategoryCache(`children.${pn}`, _fromPage);
            return _fromPage;
        }
    }

    try {
        const _baseUrl = aveGetVineBaseUrl();
        if (!_baseUrl) throw new Error('no Vine URL found');

        const _doc = await fetchCategoryPage(`${_baseUrl}?queue=all_items&pn=${pn}&cn=&page=1`);
        const _children = parseCategoryTree(_doc).children;

        writeCategoryCache(`children.${pn}`, _children);
        return _children;
    } catch (error) {
        const _reason = error?.message || error || 'unknown error';
        if (_cached) {
            console.warn(`getVineCategoryChildren(): the categories of ${pn} could not be read (${_reason}), the stored list is used`);
            return _cached.list;
        }
        throw error;
    }
}

/**
 * Returns the number of the category that is selected on a page.
 *
 * @param {Document} doc The document of the page
 * @returns {string} The number of the main category, or an empty string
 */
function getSelectedCategoryPn(doc) {
    if (!doc || typeof doc.querySelector !== 'function') return '';
    const _selected = doc.querySelector('#vvp-browse-nodes-container a.selectedNode');
    if (!_selected) return '';
    return ((_selected.getAttribute('href') || '').match(/[?&]pn=(\d+)/) || [])[1] || '';
}

/**
 * Loads one page of the Vine site and returns its document.
 *
 * @param {string} url The url of the page
 * @returns {Promise<Document>} The document of the page
 */
async function fetchCategoryPage(url) {
    const _response = await vineFetch(url);
    if (!_response.ok) throw new Error(`the page ${url} could not be loaded (${_response.status})`);
    return new DOMParser().parseFromString(await _response.text(), 'text/html');
}

/**
 * Reads the stored categories.
 *
 * The main categories and the sub categories of every main category that was
 * loaded once are stored with the time they were read.
 *
 * @returns {{parents: object|null, children: object}} The stored categories
 */
function readCategoryCache() {
    const _empty = { parents: null, children: {} };
    try {
        const _stored = JSON.parse(localStorage.getItem('AVE_CATEGORY_CACHE') || 'null');
        if (!_stored || typeof _stored !== 'object') return _empty;
        return {
            parents: _stored.parents && Array.isArray(_stored.parents.list) ? _stored.parents : null,
            children: _stored.children && typeof _stored.children === 'object' ? _stored.children : {}
        };
    } catch (error) {
        console.error(`readCategoryCache(): the stored categories could not be read: ${error}`);
        return _empty;
    }
}

/**
 * Stores a part of the categories.
 *
 * @param {string} path "parents" for the main categories, "children.<pn>" for
 *                      the sub categories of a main category
 * @param {object[]} list The categories
 */
function writeCategoryCache(path, list) {
    try {
        const _stored = readCategoryCache();
        const _entry = { ts: Date.now(), list: list };

        if (path === 'parents') _stored.parents = _entry;
        else _stored.children[path.replace('children.', '')] = _entry;

        localStorage.setItem('AVE_CATEGORY_CACHE', JSON.stringify(_stored));
    } catch (error) {
        console.error(`writeCategoryCache(): the categories could not be stored: ${error}`);
    }
}

/**
 * Checks if a stored list of categories is young enough to be used.
 *
 * @param {{ts: number}} entry The stored list
 * @returns {boolean} true if it can be used
 */
function isCategoryCacheFresh(entry) {
    return Date.now() - entry.ts < CATEGORY_CACHE_MAX_AGE_SECONDS * 1000;
}

/**
 * Checks if the stored categories are complete.
 *
 * The list is complete when the main categories and the sub categories of every
 * main category are stored and not older than a day.
 *
 * @returns {boolean} true if nothing has to be loaded
 */
function isCategoryCacheComplete() {
    const _cache = readCategoryCache();
    if (!_cache.parents || !isCategoryCacheFresh(_cache.parents)) return false;

    return _cache.parents.list.every((_parent) => _cache.children[_parent.pn] && isCategoryCacheFresh(_cache.children[_parent.pn]));
}

/**
 * Checks if the list of the categories is loaded at the moment.
 *
 * NOTE: The flag is in the local storage, so that only one tab of the browser loads
 * the pages. A flag that is older than CATEGORY_LOAD_MAX_AGE_SECONDS is ignored,
 * because it belongs to a tab that was closed while it loaded the categories.
 *
 * @returns {boolean} true if a load is running
 */
function isCategoryListLoadRunning() {
    const _startedAt = Number(localStorage.getItem('AVE_CATEGORY_LOAD_IS_RUNNING'));
    if (!Number.isFinite(_startedAt) || _startedAt <= 0) return false;
    return Date.now() - _startedAt < CATEGORY_LOAD_MAX_AGE_SECONDS * 1000;
}

/**
 * Shows the progress of the loading of the categories in the corner of the page.
 *
 * The element of the screen of the scan is used when it is there already, so that
 * both texts stand in the same place.
 *
 * @param {number} done The number of the main categories that were worked on
 * @param {number} total The number of the main categories
 */
function showCategoryLoadScreen(done, total) {
    const _text = translate('notifications', 'loadingCategories', `Kategorien werden geladen: ${done} / ${total}`, done, total);
    if (document.getElementById('ave-backgroundscan-text')) updateBackgroundScanScreenText(_text);
    else showBackgroundScanScreen(_text);
}

/**
 * Loads the whole list of the categories in the background.
 *
 * The list is loaded when it is missing or older than a day (see
 * isCategoryCacheComplete()). The pages are loaded one after the other with a delay
 * and every list is stored at once, so that an interruption does not lose what was
 * loaded (getVineCategoryParents() and getVineCategoryChildren() use the stored list
 * and do not load a page again that is fresh).
 *
 * NOTE: The pages are loaded with the same pause as the pages of the background scan
 * (see getScanDelay()), so that the loading looks like a normal scan for Amazon.
 *
 * NOTE: The list has priority over the scan, the steps of the scan wait while it is
 * loaded (see scanLoop()), so that no two pages are loaded at the same time.
 *
 * @returns {Promise<void>}
 */
async function loadCategoryListInBackground() {
    if (isCategoryCacheComplete() || isCategoryListLoadRunning()) return;

    localStorage.setItem('AVE_CATEGORY_LOAD_IS_RUNNING', String(Date.now()));
    CategoryListIsLoading = true;
    // NOTE: The screen is only removed again if it was created here, a screen of the
    // scan belongs to the scan (its next step writes the text again).
    const _ownScreen = !document.getElementById('ave-backgroundscan-text');

    try {
        const _parents = await getVineCategoryParents();
        showCategoryLoadScreen(0, _parents.length);
        if (SETTINGS.DebugLevel > 1) console.log(`loadCategoryListInBackground(): ${_parents.length} main categories`);

        const _cache = readCategoryCache();
        for (let _index = 0; _index < _parents.length; _index++) {
            const _parent = _parents[_index];
            // The sub categories that are fresh are not loaded again.
            if (_cache.children[_parent.pn] && isCategoryCacheFresh(_cache.children[_parent.pn])) continue;

            await delay(getScanDelay());
            showCategoryLoadScreen(_index + 1, _parents.length);
            try {
                await getVineCategoryChildren(_parent.pn);
            } catch (error) {
                const _reason = error?.message || error || 'unknown error';
                console.warn(`loadCategoryListInBackground(): the sub categories of ${_parent.name} could not be loaded: ${_reason}`);
            }
        }
    } catch (error) {
        const _reason = error?.message || error || 'unknown error';
        console.error(`loadCategoryListInBackground(): the categories could not be loaded: ${_reason}`);
    } finally {
        localStorage.removeItem('AVE_CATEGORY_LOAD_IS_RUNNING');
        CategoryListIsLoading = false;
        if (_ownScreen) removeBackgroundScanScreen();
        else updateBackgroundScanScreenText('');
    }
}

/**
 * Starts the background scan from its beginning.
 *
 * It is used by the button in the settings. A scan that is running is set back to
 * the first page, a scan that is waiting for the next round is started again.
 * Nothing happens while the background scan is switched off.
 */
function restartBackgroundScan() {
    if (SETTINGS.EnableBackgroundScan === false) {
        console.warn('restartBackgroundScan(): the background scan is switched off => Exit');
        return;
    }

    // NOTE: The position of the scan is kept in the local storage and it is read
    // again at the beginning of every step. The time of the last round is set to
    // 0, which makes the scan start at the beginning (see prepareScanIteration()),
    // and the fast scan is stopped, so that it does not keep a position either.
    localStorage.setItem('AVE_BACKGROUND_SCAN_LAST_TIME', 0);
    localStorage.setItem('AVE_FAST_SCAN_IS_RUNNING', false);
    localStorage.setItem('AVE_FAST_SCAN_LAST_TIME', 0);
    localStorage.setItem('AVE_BACKGROUND_SCAN_STAGE', 0);
    localStorage.setItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT', 0);
    // The pagination of the last scanned page belongs to the old position.
    lastScanPaginationData = undefined;
    // The next step of the scan is made at once.
    scanStepImmediately = true;

    if (BackGroundScanIsRunning) {
        updateBackgroundScanScreenText('Start Background Scanner');
        return;
    }

    // No scan is running, so the loop is started again. It sets the flag itself,
    // but it is set here as well, because the scan is started with a delay.
    console.log('restartBackgroundScan(): the background scan was not running, it is started now');
    initBackgroundScan();
    scanStepImmediately = true;
}

/**
 * The default interval of the turbo scan in seconds. It is used, if the setting
 * "TurboScanIntervalSeconds" is not set.
 */
const TURBO_SCAN_INTERVAL_SECONDS = 30;

/** The smallest interval that is allowed for the turbo scan in seconds. */
const MIN_TURBO_SCAN_INTERVAL_SECONDS = 10;

/**
 * The id of the virtual category "Alle Produkte" of the turbo scan.
 *
 * It is an entry of the category list in the settings, but it is not a category of
 * Amazon: the step loads the normal first page of the products (the same URL as the
 * background scan) when it is the turn of this id. The id has no numbers, so
 * parseTurboScanCategory() returns empty numbers for it.
 */
const TURBO_SCAN_ALL_CATEGORY_ID = 'all';

/**
 * Returns the interval of the turbo scan.
 *
 * The interval is counted from the end of the last round, so that every category
 * is loaded once in the interval.
 *
 * @returns {number} The interval in seconds
 */
function getTurboScanIntervalSeconds() {
    const _configured = Number(SETTINGS.TurboScanIntervalSeconds);
    if (!Number.isFinite(_configured)) return TURBO_SCAN_INTERVAL_SECONDS;
    return Math.max(MIN_TURBO_SCAN_INTERVAL_SECONDS, _configured);
}

/**
 * Returns the categories that the turbo scan watches.
 *
 * Only the numbers of the categories are stored ("pn" for a main category and
 * "pn/cn" for a sub category), the names are only used for the display.
 *
 * @returns {string[]} The ids of the categories
 */
function getTurboScanCategories() {
    const _stored = Array.isArray(SETTINGS.TurboScanCategories) ? SETTINGS.TurboScanCategories : [];
    const _categories = _stored.filter((entry) => typeof entry === 'string' && /^\d+(\/\d+)?$/.test(entry));

    // NOTE: The virtual category "Alle Produkte" is loaded at the end of the round,
    // after all the categories of Amazon, whatever the order in the settings is.
    if (_stored.includes(TURBO_SCAN_ALL_CATEGORY_ID)) _categories.push(TURBO_SCAN_ALL_CATEGORY_ID);
    return _categories;
}

/**
 * Returns the names of a category of the settings.
 *
 * The names come from the list of the categories (see getVineCategoryParents()
 * and getVineCategoryChildren()). The name of the main category is always part of
 * it, so that a search for the main category matches as well.
 *
 * NOTE: The list is stored for a day, so this does not load a page for every
 * step. An empty result is returned when the category is not in the list, e.g.
 * because the list could not be loaded.
 *
 * @param {string} id The id of the category ("10925031" or "10925031/87837030")
 * @returns {Promise<string>} "main" or "main > sub" or an empty string
 */
async function getCategoryTextById(id) {
    const _category = parseTurboScanCategory(id);

    try {
        const _parents = await getVineCategoryParents();
        const _parent = _parents.find((entry) => entry.pn === _category.pn);
        if (!_parent) return '';
        if (!_category.cn) return _parent.name;

        const _children = await getVineCategoryChildren(_category.pn);
        const _child = _children.find((entry) => entry.cn === _category.cn);
        return _child ? `${_parent.name} > ${_child.name}` : _parent.name;
    } catch (error) {
        console.error(`getCategoryTextById(): the name of ${id} could not be read: ${error}`);
        return '';
    }
}

/**
 * Splits the id of a category into its numbers.
 *
 * @param {string} id The id of the category ("10925031" or "10925031/87837030")
 * @returns {{pn: string, cn: string}} The numbers of the category
 */
function parseTurboScanCategory(id) {
    // NOTE: The virtual category "Alle Produkte" has no numbers, the empty numbers
    // make the step load the normal first page of the products.
    if (String(id) === TURBO_SCAN_ALL_CATEGORY_ID) return { pn: '', cn: '' };

    const _parts = String(id).split('/');
    return { pn: _parts[0], cn: _parts[1] || '' };
}

/**
 * Returns the position of the turbo scan in the list of the categories.
 *
 * @returns {number} The index of the category that is loaded next
 */
function getTurboScanIndex() {
    const _index = parseInt(localStorage.getItem('AVE_TURBO_SCAN_CATEGORY_INDEX'), 10);
    const _length = getTurboScanCategories().length;
    if (!Number.isFinite(_index) || _index < 0 || _index >= _length) return 0;
    return _index;
}

/**
 * Checks if the turbo scan has to make a step now.
 *
 * The categories are loaded one after the other: while a round is running (the
 * position is not the first category) the next step is made at once. The waiting
 * time starts at the end of a round.
 *
 * @returns {boolean} true if a category has to be loaded now
 */
function isTurboScanDue() {
    if (SETTINGS.EnableTurboScan !== true) return false;
    if (getTurboScanCategories().length === 0) return false;

    // A round that is running is continued without a waiting time.
    if (getTurboScanIndex() > 0) return true;

    const _waitingMS = Date.now() - (Number(localStorage.getItem('AVE_TURBO_SCAN_LAST_TIME')) || 0);
    return _waitingMS >= getTurboScanIntervalSeconds() * 1000;
}

/**
 * One step of the scan loop: the first page of the next category of the turbo
 * scan.
 *
 * The page is scanned like a page of the background scan, so that new products
 * are stored and the search for the keywords runs for them. The position of the
 * round is kept in the local storage.
 *
 * NOTE: The step is made in the loop of the scans, so that the requests are made
 * one after the other and Amazon does not block the account.
 *
 * @returns {Promise<void>} Resolves when the page was scanned
 */
async function scanStepTurbo() {
    const _categories = getTurboScanCategories();
    if (_categories.length === 0) return;

    const _index = getTurboScanIndex();
    const _category = parseTurboScanCategory(_categories[_index]);
    const _baseUrl = aveGetVineBaseUrl();
    if (!_baseUrl) {
        console.warn('scanStepTurbo(): no Vine URL found => Exit');
        return;
    }

    const _url = `${_baseUrl}?queue=all_items&pn=${_category.pn}&cn=${_category.cn}&page=1`;
    // NOTE: The names of the category are given to the scanner, so that a search
    // for the category can match the name of the sub category as well.
    const _categoryText = await getCategoryTextById(_categories[_index]);
    updateBackgroundScanScreenText(`Turbo Scanner: ${_index + 1} / ${_categories.length}`);
    if (SETTINGS.DebugLevel > 1) console.log(`scanStepTurbo(): loading ${_url} (${_categoryText})`);

    await new Promise((resolve) => {
        backGroundTileScanner(
            _url,
            (newCount) => {
                if (SETTINGS.DebugLevel > 1) console.log(`scanStepTurbo(): the page of ${_category.pn} has ${newCount} new products`);
                resolve();
            },
            { categoryText: _categoryText }
        );
    });

    // NOTE: A round is complete when the position is back at the first category.
    // Only then the waiting time of the next round starts.
    const _nextIndex = _index + 1 >= _categories.length ? 0 : _index + 1;
    localStorage.setItem('AVE_TURBO_SCAN_CATEGORY_INDEX', _nextIndex);
    if (_nextIndex === 0) localStorage.setItem('AVE_TURBO_SCAN_LAST_TIME', Date.now());
}

/**
 * One step of the scan loop: one page of the stage that is due.
 *
 * The step only decides what has to be scanned, the scanning itself is done by
 * backGroundTileScanner(). The step is done when backgroundScanFinished() is
 * called, which happens after the page was scanned or directly for the stages
 * that do not load a page.
 *
 * @param {string} baseUrl The base url of the Vine pages
 * @param {BackgroundScanState} state The state of the scan
 */
async function scanStepBackground(baseUrl, state) {
    const _startTime = performance.now(); // Get the Starttime to calculate the speed

    if (state.loopIsWorking) return;
    state.loopIsWorking = true;

    // NOTE: A stage that is not known would stop the loop, because the step
    // would never be finished. The scan is set back to its beginning instead.
    if (state.stage < 0 || state.stage > 4) {
        console.error(`scanStepBackground(): the stage ${state.stage} is not known, the scan is restarted`);
        state.stage = 0;
        state.subStage = 0;
        state.loopIsWorking = false;
        return;
    }

    prepareFastScan();

    const _iteration = prepareScanIteration(state, _startTime);

    await new Promise((resolve) => {
        scanStepDone = resolve;

        switch (state.stage) {
            case 0:
                scanStageZero(baseUrl, state, _iteration);
                break;
            case 1:
                scanStageEncore(baseUrl, state, _iteration);
                break;
            case 2:
                scanStageSkip(baseUrl, state, _iteration);
                break;
            case 3:
                scanStageCleanup(baseUrl, state, _iteration);
                break;
            case 4:
                scanStageIdle(baseUrl, state, _iteration);
                break;
        }
    });

    scanStepDone = null;
}

/**
 * Returns the waiting time between two pages of the scan.
 *
 * @returns {number} The waiting time in milliseconds
 */
function getScanDelay() {
    return SETTINGS.BackGroundScanDelayPerPage + Math.round(Math.random() * SETTINGS.BackGroundScannerRandomness);
}

/**
 * The minimum time between two fast scans in seconds. It is used, if the
 * setting "FastScanIntervalSeconds" is not set.
 */
const FAST_SCAN_INTERVAL_SECONDS = 300;

/**
 * The smallest interval that is allowed for the fast scan in seconds.
 *
 * NOTE: A fast scan loads the first pages of the product list, so a very short
 * interval would load them again and again.
 */
const MIN_FAST_SCAN_INTERVAL_SECONDS = 30;

/**
 * Returns the minimum time between two fast scans.
 *
 * The time is taken from the setting "FastScanIntervalSeconds". It was counted
 * from the delay per page of the background scan before, so a faster background
 * scan made the fast scan run much more often.
 *
 * @returns {number} The interval in seconds
 */
function getFastScanIntervalSeconds() {
    const _configured = Number(SETTINGS.FastScanIntervalSeconds);
    if (!Number.isFinite(_configured)) return FAST_SCAN_INTERVAL_SECONDS;
    return Math.max(MIN_FAST_SCAN_INTERVAL_SECONDS, _configured);
}

/**
 * Reads the state of the fast scan from the local storage.
 *
 * A fast scan is a shortened version of the background scan. It is only started
 * if the last scan is long enough ago and the scan is at the beginning, so that
 * a possible product drop is found early.
 *
 * NOTE: The reads have to stay in this order, because the sequence of the local
 * storage accesses is part of the behaviour of the scan.
 *
 * @returns {{running: boolean, due: boolean}} true if a fast scan is already
 *                                   running and true if it has to be started
 */
function getFastScanState() {
    // NOTE: The fast scan can be switched off. Then it is never started and a
    // running fast scan is stopped (see prepareFastScan()).
    if (SETTINGS.EnableFastScan === false) return { running: false, due: false };

    if (localStorage.getItem('AVE_FAST_SCAN_IS_RUNNING') == 'true') return { running: true, due: false };

    const _backgroundScanStage = localStorage.getItem('AVE_BACKGROUND_SCAN_STAGE') || -1;
    const _backgroundScanPageMax = localStorage.getItem('AVE_BACKGROUND_SCAN_PAGE_MAX') || -1;
    const _backgroundScanPageCurrent = localStorage.getItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT') || -1;

    const _fastTimeWaitingMS = Date.now() - (localStorage.getItem('AVE_FAST_SCAN_LAST_TIME') || 0);
    const _fastTimeWaitingSec = _fastTimeWaitingMS / 1000;
    const _fastTimeIntervalSec = getFastScanIntervalSeconds();

    // The fast scan is started if the last scan is long enough ago, if the scan
    //   is not at the very beginning and if it did not just start with the encore
    //   queue. The conditions are combined into one expression, because every
    //   single one of them would set the same flag.
    const _due =
        !(_fastTimeWaitingSec < _fastTimeIntervalSec) &&
        !(_backgroundScanStage <= 0) &&
        !(_backgroundScanPageMax <= 0) &&
        !(_backgroundScanStage == 1 && _backgroundScanPageCurrent <= 0) &&
        !(_backgroundScanStage == 1 && _backgroundScanPageCurrent < _backgroundScanPageMax / 20);

    return { running: false, due: _due };
}

/**
 * Starts a fast scan.
 *
 * The position of the background scan is remembered, so that it can be restored
 * after the fast scan stopped, and the scan is set to its beginning.
 *
 * NOTE: The writes have to stay in this order, because the sequence of the local
 * storage accesses is part of the behaviour of the scan.
 */
function startFastScan() {
    if (SETTINGS.DebugLevel > 10) console.log('scanLoop(): starting fast scan');
    localStorage.setItem('AVE_FAST_SCAN_IS_RUNNING', true);
    localStorage.setItem('AVE_FAST_SCAN_PREVIOUS_NEW_COUNTS', '-1:-1:-1:-1');
    localStorage.setItem('AVE_LAST_BACKGROUND_SCAN_PAGE_CURRENT', localStorage.getItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT'));
    localStorage.setItem('AVE_LAST_BACKGROUND_SCAN_STAGE', localStorage.getItem('AVE_BACKGROUND_SCAN_STAGE'));
    localStorage.setItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT', 0);
    localStorage.setItem('AVE_BACKGROUND_SCAN_STAGE', 0);
    localStorage.setItem('AVE_NEW_COUNT', 0);
}

/**
 * Decides if a fast scan is started and starts it.
 */
function prepareFastScan() {
    const _state = getFastScanState();
    // A running fast scan is not started again and must not be switched off.
    if (_state.running) return;

    if (_state.due) startFastScan();
    else localStorage.setItem('AVE_FAST_SCAN_IS_RUNNING', false);
}

/**
 * Determines the stage and the sub stage of the current iteration.
 *
 * @param {BackgroundScanState} state The state of the scan
 * @param {number} startTime The start time of the iteration (performance.now)
 * @returns {BackgroundScanIteration} The values of the current iteration
 */
function prepareScanIteration(state, startTime) {
    const _timeWaitingMS = Date.now() - (localStorage.getItem('AVE_BACKGROUND_SCAN_LAST_TIME') || 0);
    const _timeWaitingMin = _timeWaitingMS / 1000 / 60;

    if (SETTINGS.DebugLevel > 10) console.log('initBackgroundScan(): TimeWaitingMin ', _timeWaitingMin);

    // The scan is restarted after 10 hours
    if (_timeWaitingMin > 600) {
        state.stage = 0;
        state.subStage = 0;
        localStorage.setItem('AVE_BACKGROUND_SCAN_LAST_TIME', Date.now());
        localStorage.setItem('AVE_FAST_SCAN_IS_RUNNING', false);
    } else {
        state.stage = parseInt(localStorage.getItem('AVE_BACKGROUND_SCAN_STAGE')) || 0;
        state.subStage = parseInt(localStorage.getItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT')) || 0;
    }

    if (SETTINGS.DebugLevel > 10)
        console.log('initBackgroundScan(): loop with _backgroundScanStage ', state.stage, ' and Substage: ', state.subStage);

    let _scannerName;
    if (localStorage.getItem('AVE_FAST_SCAN_IS_RUNNING') == 'true') {
        _scannerName = 'Fast Scanner';
    } else {
        _scannerName = 'Background Scanner';
    }

    return {
        startTime: startTime,
        timeWaitingMS: _timeWaitingMS,
        timeWaitingMin: _timeWaitingMin,
        scannerName: _scannerName
    };
}

/**
 * Stage 0 of the background scan: the potluck and the last chance queue.
 *
 * @param {string} baseUrl The base url of the Vine pages
 * @param {BackgroundScanState} state The state of the scan
 * @param {BackgroundScanIteration} iteration The values of the current iteration
 */
function scanStageZero(baseUrl, state, iteration) {
    if (SETTINGS.DebugLevel > 10) console.log('initBackgroundScan().loop.case.0 with _subStage: ', state.subStage);
    if (state.stageZeroSites[state.subStage]) {
        updateBackgroundScanScreenText(
            `${iteration.scannerName} ${state.stageZeroSites[state.subStage].replace('queue=', '')} Page: ${state.subStage + 1} / ${state.pageMax}`
        );
        if (SETTINGS.DebugLevel > 10) console.log('initBackgroundScan().loop.case.0 with _subStage: ', state.subStage, ' inside IF');
        backGroundTileScanner(`${baseUrl}?${state.stageZeroSites[state.subStage]}`, (newCount) => {
            backgroundScanFinished(baseUrl, state, iteration, newCount);
        });
        state.subStage++;
    } else {
        if (SETTINGS.DebugLevel > 10) console.log('initBackgroundScan().loop.case.0 with _subStage: ', state.subStage, ' inside ELSE');
        state.subStage = 0;
        localStorage.setItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT', state.subStage);
        state.stage++;
        backgroundScanFinished(baseUrl, state, iteration);
    }
}

/**
 * Stage 1 of the background scan: the encore queue, page by page.
 *
 * @param {string} baseUrl The base url of the Vine pages
 * @param {BackgroundScanState} state The state of the scan
 * @param {BackgroundScanIteration} iteration The values of the current iteration
 */
function scanStageEncore(baseUrl, state, iteration) {
    state.subStage = parseInt(localStorage.getItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT')) || 0;

    if (SETTINGS.DebugLevel > 10) console.log('initBackgroundScan().loop.case.1 update PAGE_MAX');

    // NOTE: The pagination of the last scanned page is used. It cannot
    //   be read from the iframe anymore, because the iframe is removed
    //   after every scanned page (see createScanIframe()).
    const _pagedate = lastScanPaginationData;
    if (_pagedate) {
        state.pageMax = _pagedate.maxPage;
        localStorage.setItem('AVE_BACKGROUND_SCAN_PAGE_MAX', state.pageMax);
    } else {
        state.pageMax = parseInt(localStorage.getItem('AVE_BACKGROUND_SCAN_PAGE_MAX')) || 0;
    }

    if (SETTINGS.DebugLevel > 10) console.log('initBackgroundScan().loop.case.1 with _subStage: ', state.subStage);

    // The scan continues as long as the first page was not reached or the
    // maximum number of pages is not reached yet
    if (state.subStage == 0 || state.subStage < state.pageMax) {
        updateBackgroundScanScreenText(`${iteration.scannerName} encore Page: ${state.subStage + 1} / ${state.pageMax}`);
        backGroundTileScanner(`${baseUrl}?queue=encore&pn=&cn=&page=${state.subStage + 1}`, (newCount) => {
            backgroundScanFinished(baseUrl, state, iteration, newCount);
        });
        state.subStage++;
        localStorage.setItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT', state.subStage);
    } else {
        localStorage.setItem('AVE_BACKGROUND_SCAN_LAST_TIME', Date.now());
        state.subStage = 0;
        state.stage++;
        backgroundScanFinished(baseUrl, state, iteration);
    }
}

/**
 * Stage 2 of the background scan.
 *
 * This stage would query additional values (tax, real prize, ...), but it is
 * disabled because of the bugs with fetching the tax.
 *
 * @param {string} baseUrl The base url of the Vine pages
 * @param {BackgroundScanState} state The state of the scan
 * @param {BackgroundScanIteration} iteration The values of the current iteration
 */
function scanStageSkip(baseUrl, state, iteration) {
    //Disaled due to Bugs fetching the Tax
    state.stage++;
    backgroundScanFinished(baseUrl, state, iteration);
}

/**
 * Stage 3 of the background scan: the cleanup of the database.
 *
 * @param {string} baseUrl The base url of the Vine pages
 * @param {BackgroundScanState} state The state of the scan
 * @param {BackgroundScanIteration} iteration The values of the current iteration
 */
function scanStageCleanup(baseUrl, state, iteration) {
    cleanUpDatabase();
    state.stage++;
    backgroundScanFinished(baseUrl, state, iteration);
}

/**
 * Stage 4 of the background scan: waiting for the next scan.
 *
 * @param {string} baseUrl The base url of the Vine pages
 * @param {BackgroundScanState} state The state of the scan
 * @param {BackgroundScanIteration} iteration The values of the current iteration
 */
function scanStageIdle(baseUrl, state, iteration) {
    updateBackgroundScanScreenText(
        `${iteration.scannerName} Time Waiting: ${formatDuration(SETTINGS.IdlePeriodAfterScan * 60 * 1000 - iteration.timeWaitingMS)}`
    );

    if (iteration.timeWaitingMin > SETTINGS.IdlePeriodAfterScan) {
        state.stage = 0;
        state.subStage = 0;
    }
    backgroundScanFinished(baseUrl, state, iteration);
}

/**
 * Sends the notification about a possible product drop.
 *
 * @param {number} _newCount The number of the new products of the fast scan
 */
function notifyAboutProductDrop(_newCount) {
    if (SETTINGS.NewItemsNotificationThreshold <= 0 || _newCount < SETTINGS.NewItemsNotificationThreshold) return;

    const _lastDropMS = Date.now() - (localStorage.getItem('AVE_LAST_DROP') || 0);
    const _lastDropMinutes = _lastDropMS / 1000 / 60;

    if (_lastDropMinutes <= SETTINGS.NewItemsNotificationRepititionMinutes) return;

    localStorage.setItem('AVE_LAST_DROP', Date.now());

    if (SETTINGS.GotifyUrl) {
        gotifyNotification(`Possible new product drop starting, Amazon Vine Explorer has ${_newCount} new products`);
    }

    if (SETTINGS.EnableDesktopNotifikation) {
        desktopNotifikation(
            `Amazon Vine Explorer - ${AVE_VERSION}`,
            `Possible new product drop starting, Amazon Vine Explorer has ${_newCount} new products`
        );
    }
}

/**
 * Decides if the fast scan has to be stopped.
 *
 * The fast scan is stopped if the scan passed the stage that it started with,
 * if no new product was found or if the scan did not get any further.
 *
 * @param {object} _fastScanState The state of the fast scan
 * @param {number} newCount The number of the new products of the last iteration
 * @returns {boolean} true if the fast scan has to be stopped
 */
function shouldStopFastScan(_fastScanState, newCount) {
    const _backGroundScanStage = _fastScanState.stage;
    const _lastBackGroundScanStage = _fastScanState.lastStage;
    const _scanPageCurrent = _fastScanState.pageCurrent;
    const _lastScanPageCurrent = _fastScanState.lastPageCurrent;

    // The scan is past the stage that the fast scan started with.
    if (_backGroundScanStage > 1) return true;

    if (SETTINGS.DebugLevel > 10)
        console.log(
            `checking fast scan AVE_FAST_SCAN_PREVIOUS_NEW_COUNTS=${localStorage.getItem('AVE_FAST_SCAN_PREVIOUS_NEW_COUNTS')} _backGroundScanStage=${_backGroundScanStage} newCount=${newCount}`
        );

    // The scan did not find anything and the previous runs did not find anything either.
    if (
        _backGroundScanStage > 0 &&
        newCount === 0 &&
        (!localStorage.getItem('AVE_FAST_SCAN_PREVIOUS_NEW_COUNTS').match(/^[-0-9]+(:[-0-9]+){3}/) ||
            localStorage.getItem('AVE_FAST_SCAN_PREVIOUS_NEW_COUNTS') == '0:0:0:0')
    ) {
        return true;
    }

    // The scan did not get any further than the last run of the fast scan.
    if (
        _backGroundScanStage == 1 &&
        _lastBackGroundScanStage == 1 &&
        _scanPageCurrent > 0 &&
        _scanPageCurrent - _lastScanPageCurrent >= 0
    ) {
        return true;
    }

    return false;
}

/**
 * Restores the values of the background scan and stops the fast scan.
 *
 * @param {object} _fastScanState The state of the fast scan
 */
function stopFastScan(_fastScanState) {
    if (SETTINGS.DebugLevel > 10)
        console.log(
            `stopping fast scan AVE_FAST_SCAN_PREVIOUS_NEW_COUNTS=${localStorage.getItem('AVE_FAST_SCAN_PREVIOUS_NEW_COUNTS')} _backGroundScanStage=${_fastScanState.stage} newCount=${_fastScanState.newCount}`
        );
    localStorage.setItem('AVE_FAST_SCAN_IS_RUNNING', false);
    localStorage.setItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT', _fastScanState.lastPageCurrent);
    localStorage.setItem('AVE_BACKGROUND_SCAN_STAGE', _fastScanState.lastStage);
    localStorage.setItem('AVE_FAST_SCAN_LAST_TIME', Date.now());
}

/**
 * Handles the end of an iteration of the scan while a fast scan is running.
 *
 * @param {number} newCount The number of the new products of the last iteration
 */
function handleFastScanFinished(newCount) {
    const _fastScanState = {
        stage: localStorage.getItem('AVE_BACKGROUND_SCAN_STAGE') || 0,
        lastStage: localStorage.getItem('AVE_LAST_BACKGROUND_SCAN_STAGE') || 0,
        lastPageCurrent: localStorage.getItem('AVE_LAST_BACKGROUND_SCAN_PAGE_CURRENT') || 0,
        pageCurrent: localStorage.getItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT') || 0,
        newCount: newCount
    };

    const _newCount = parseInt(newCount || 0, 10) + parseInt(localStorage.getItem('AVE_NEW_COUNT') || 0, 10);
    localStorage.setItem('AVE_NEW_COUNT', _newCount);

    notifyAboutProductDrop(_newCount);

    const _stopFastScan = shouldStopFastScan(_fastScanState, newCount);

    if (_fastScanState.stage > 0 && newCount >= 0) {
        localStorage.setItem(
            'AVE_FAST_SCAN_PREVIOUS_NEW_COUNTS',
            (localStorage.getItem('AVE_FAST_SCAN_PREVIOUS_NEW_COUNTS') + ':' + newCount).replace(/^[^:]+:/, '')
        );
    }

    if (_stopFastScan) {
        stopFastScan(_fastScanState);
    }
}

/**
 * Handles the end of an iteration of the scan and starts the next one.
 *
 * @param {string} baseUrl The base url of the Vine pages
 * @param {object} state The state of the scan
 * @param {object} iteration The values of the current iteration
 * @param {number} newCount The number of the new products of the last iteration
 */
function backgroundScanFinished(baseUrl, state, iteration, newCount) {
    if (SETTINGS.DebugLevel > 10)
        console.log(
            `initBackgroundScan()._scanFinished(): newCount=${newCount} _backGroundScanStage=${state.stage} _subStage=${state.subStage} AVE_FAST_SCAN_IS_RUNNING=${localStorage.getItem('AVE_FAST_SCAN_IS_RUNNING')}`
        );
    localStorage.setItem('AVE_BACKGROUND_SCAN_STAGE', state.stage);
    localStorage.setItem('AVE_BACKGROUND_SCAN_PAGE_CURRENT', state.subStage);
    state.loopIsWorking = false;

    if (localStorage.getItem('AVE_FAST_SCAN_IS_RUNNING') == 'true') {
        handleFastScanFinished(newCount);
    }

    const _timeElapsed = performance.now() - iteration.startTime;
    if (SETTINGS.DebugLevel > 10) console.log('scanLoop(): Scantime: ', _timeElapsed);

    // NOTE: The waiting time is applied by the loop before the next step, so the
    // step only has to tell the loop that it is done.
    const _done = scanStepDone;
    scanStepDone = null;
    if (_done) _done();
}

/**
 * Converts a duration in milliseconds into a readable string.
 *
 * @param {number} duration The duration in milliseconds
 * @returns {string} The duration as a string (e.g. "1h 5m 3s")
 */
function formatDuration(duration) {
    const portions = [];

    const msInHour = 1000 * 60 * 60;
    const hours = Math.trunc(duration / msInHour);
    if (hours > 0) {
        portions.push(hours + 'h');
        duration = duration - hours * msInHour;
    }

    const msInMinute = 1000 * 60;
    const minutes = Math.trunc(duration / msInMinute);
    if (minutes > 0) {
        portions.push(minutes + 'm');
        duration = duration - minutes * msInMinute;
    }

    const seconds = Math.trunc(duration / 1000);
    if (seconds > 0) {
        portions.push(seconds + 's');
    }

    return portions.join(' ');
}

/**
 * Creates the hidden iframe that loads a single page of the background scan.
 *
 * NOTE: The iframe is intentionally NOT reused for the next page. A reused iframe
 * keeps a session history with one entry per navigation, and the renderer holds
 * the documents of those entries in memory. That made the memory usage of the
 * renderer grow with every scanned page (measured: ~670 MB less 'anon' memory
 * with a fresh iframe per page). A new iframe starts with an empty history and
 * is removed again after the page was scanned.
 *
 * @param {string} url The URL that the iframe has to load
 * @returns {HTMLIFrameElement} The created iframe
 */
function createScanIframe(url) {
    const _iframe = document.createElement('iframe');
    _iframe.id = 'ave-iframe-backgroundloader';
    _iframe.style.position = 'fixed';
    _iframe.style.top = '0';
    _iframe.style.left = '-10000';
    _iframe.style.width = '100%';
    _iframe.style.height = '100%';
    _iframe.style.display = 'none';
    _iframe.style.zIndex = '100';
    _iframe.src = url;
    document.body.appendChild(_iframe);
    return _iframe;
}

/**
 * Removes the iframe of a background scan page and releases its memory.
 * @param {HTMLIFrameElement} iframe The iframe to remove
 */
function removeScanIframe(iframe) {
    if (!iframe) return;
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
}

/**
 * Loads a page of the Vine site in a hidden iframe and reads its tiles.
 *
 * The page is loaded in an iframe, so that the user does not see it and the
 * products of the page are not shown.
 *
 * @param {string} url The URL of the page
 * @param {function} cb The function that is called with the number of the new
 *                       products
 * @param {object} [options] The options of the scan. "categoryText" names the
 *                           category of the page (the turbo scan knows it, the
 *                           background scan reads it from the side bar)
 */
function backGroundTileScanner(url, cb, options = {}) {
    if (SETTINGS.DebugLevel > 10) console.log(`Called backgroundTileScanner(${url})`);
    const _iconLoading = addLoadingSymbol();

    // NOTE: A fresh iframe per page, so that the session history of the frame
    // does not grow with every scanned page (see createScanIframe()).
    const _iframe = createScanIframe(url);

    // NOTE: The iframe is created with the target URL, so it starts with an empty
    //   about:blank document. The scanner waits until the requested page is loaded.
    //
    //   KNOWN: Accessing contentWindow.document could throw SecurityError on cross-origin
    //   navigation, but Amazon Vine keeps the iframe on the same origin in practice.

    // Maximum number of checks (every 100ms) before the scan gives up on this page.
    // Without it the scan could wait forever if the page does not load.
    const _maxTicks = 300;
    let _tickCount = 0;

    const _loopDelay = setInterval(() => {
        _tickCount++;
        const _liveDoc = _iframe.contentWindow.document;
        const _liveUrl = _liveDoc.location ? _liveDoc.location.href : '';
        // The page counts as loaded when the document is complete, the URL is not
        //   about:blank and the body has content. The about:blank document of the
        //   fresh iframe is already "complete", so readyState alone is not enough.
        const _hasContent = !!(_liveDoc.body && _liveDoc.body.childElementCount > 0);
        const _hasNewPage = _liveUrl !== '' && _liveUrl !== 'about:blank' && _hasContent;
        const _isLoaded = _liveDoc.readyState === 'complete';

        if (SETTINGS.DebugLevel > 10) {
            console.log(`backgroundTileScanner(): tick ${_tickCount}, new page: ${_hasNewPage}, loaded: ${_isLoaded}`);
        }

        // Wait for the requested page. If it does not arrive in time, the scan continues
        // with the next page instead of waiting forever.
        if ((!_hasNewPage || !_isLoaded) && _tickCount < _maxTicks) return;

        if (_tickCount >= _maxTicks) {
            console.warn(`BACKGROUNDSCAN => the page ${url} was not loaded in time, the scan continues with the next page`);
        }

        // NOTE: The document is only kept for debugging. It would otherwise retain
        //   the whole page (including the decoded images) in the memory of the
        //   renderer for the rest of the session.
        if (SETTINGS.DebugLevel > 10) unsafeWindow.ave.backGroundIFrame = _liveDoc;
        const _tiles = _liveDoc.querySelectorAll('.vvp-item-tile');
        const _tilesLength = _tiles.length;

        // The pagination of the scanned page is cached, because the iframe (and
        // with it the document) is removed after the scan.
        lastScanPaginationData = getPageinationData(_liveDoc);
        if (SETTINGS.DebugLevel > 10) {
            console.log(`BACKGROUNDSCAN DIAG => requested: ${url}`);
            console.log(`BACKGROUNDSCAN DIAG => live iframe url: ${_liveUrl}`);
            console.log(`BACKGROUNDSCAN DIAG => tiles: ${_tilesLength}`);
            console.log(`BackgroundsScan Querryd: ${url} and got ${_tilesLength} Tiles`);
        }
        // NOTE: The interval has to be cleared before anything else that can throw,
        // otherwise the scan would run into an endless loop of errors.
        clearInterval(_loopDelay);

        if (_tilesLength > 0) {
            // The caller can name the category (the turbo scan knows it), otherwise
            // it is read from the side bar of the scanned page.
            const pageCategoryText = options.categoryText || getPageCategoryText(_liveDoc);
            let _newCount = 0;
            let _returned = 0;
            const _tilesProm = [];
            for (let i = 0; i < _tilesLength; i++) {
                _tilesProm.push(
                    parseTileData(_tiles[i]).then((prod) => {
                        _returned++;
                        if (SETTINGS.DebugLevel > 14)
                            console.log(`BACKGROUNDSCAN => Got TileData Back: Tile ${_returned}/${_tilesLength} =>`, prod);
                        // NOTE: The name of the category of the scanned page is given to
                        // the search of the keywords. It is not stored in the database.
                        addProductToKeywordSearch(prod, pageCategoryText);
                        if (!prod.gotFromDB) {
                            ++_newCount;
                            // NOTE: database.add() is fire-and-forget on purpose. Awaiting it
                            //   would delay the scan unnecessarily. Failed writes are caught by
                            //   .catch() and logged. _newCount may be slightly off if a write
                            //   fails, but the scan catches the product on the next cycle.
                            database.add(prod).catch((error) => {
                                console.error(`BACKGROUNDSCAN => Could not save the product ${prod.id}: ${error}`);
                            });
                        }
                    })
                );
            }

            // NOTE: allSettled() does not throw, so the rejected tiles would be lost
            // silently. They are collected here to make the failures visible.
            Promise.allSettled(_tilesProm).then((_results) => {
                const _failed = _results.filter((_result) => _result.status === 'rejected');
                if (_failed.length > 0) {
                    console.warn(`BACKGROUNDSCAN => ${_failed.length} of ${_tilesLength} tiles could not be processed`);
                    if (SETTINGS.DebugLevel > 10) {
                        for (const _result of _failed) {
                            console.warn(`BACKGROUNDSCAN => Tile failed: ${_result.reason?.message || _result.reason}`);
                        }
                    }
                }
                // The iframe is removed after the tiles were processed, so that the
                // document stays intact while the tiles are parsed.
                removeScanIframe(_iframe);
                cb(_newCount);
                _iconLoading.remove();
            });
        } else {
            if (SETTINGS.DebugLevel > 10) console.log(`BACKGROUNDSCAN => We dont have anything to do here anything => resume autoscan`);
            removeScanIframe(_iframe);
            cb(); // We dont have to do here anything
            _iconLoading.remove();
        }
    }, 100);
}

/**
 * Shows the text of the background scan in the bottom left corner of the page.
 * @param {string} text The text that is shown
 */
function showBackgroundScanScreen(text) {
    const _text = document.createElement('div');
    _text.style.position = 'fixed';
    _text.style.bottom = '35px';
    _text.style.left = '35px';
    _text.style.color = 'orange'; // Text colour
    _text.style.textAlign = 'center';
    _text.style.fontSize = '10px'; // Font size of the text
    _text.style.lineHeight = '1';
    _text.style.zIndex = '9999';
    _text.innerHTML = `<p id="ave-backgroundscan-text">${text}</p>`;

    document.body.appendChild(_text);
}

/**
 * Updates the text of the background scan in the bottom left corner.
 * @param {string} text The new text
 */
function updateBackgroundScanScreenText(text = '') {
    const _elem = document.getElementById('ave-backgroundscan-text');
    _elem.textContent = text;
}

/**
 * Removes the text of the background scan screen from the page.
 */
function removeBackgroundScanScreen() {
    const _elem = document.getElementById('ave-backgroundscan-text');
    if (_elem && _elem.parentElement) _elem.parentElement.remove();
}

/**
 * Keeps an element at a fixed position, while the page is scrolled.
 *
 * The element is only moved, if the user scrolled past the position where it
 * was when the page was loaded.
 *
 * @param {string} elemID The id of the element
 * @param {string} dist The distance to the top of the viewport
 */
function stickElementToTopScrollEVhandler(elemID, dist) {
    const _elem = document.getElementById(elemID);
    if (_elem) {
        const maxScrollHeight = Math.max(
            document.body.scrollHeight - window.innerHeight,
            document.documentElement.scrollHeight - window.innerHeight
        );

        requestAnimationFrame(() => {
            const _elemRect = _elem.getBoundingClientRect();

            const _elemInitialTop = parseInt(_elem.getAttribute('ave-data-default-top'));
            if (!_elemInitialTop) {
                _elem.setAttribute('ave-data-default-top', window.scrollY + _elemRect.top);
            }
            if (!_elem || !_elemRect) return;

            if (SETTINGS.DebugLevel > 10)
                console.log(`### scrollY:${window.scrollY} maxScrollHeigt ${maxScrollHeight} initialTop: ${_elemInitialTop}`);

            if (window.scrollY >= _elemInitialTop - parseInt(dist)) {
                _elem.style.position = 'fixed';
                _elem.style.top = dist;
            } else {
                _elem.style.position = 'static';
            }
        });
    }
}

let lastDesktopNotifikationTimestamp = 0;

/**
 * Update the favorites badge count in the navigation bar.
 */
/**
 * Updates the badge of the favorites button with the number of the favorites.
 */
function updateFavoritesBtn() {
    database.getFavEntries().then((favArr) => {
        const _btnFavBadge = document.getElementById('ave-fav-items-btn-badge');
        if (favArr.length > 0) {
            _btnFavBadge.style.display = 'inline-block';
            _btnFavBadge.innerText = favArr.length;
        } else {
            _btnFavBadge.style.display = 'none';
            _btnFavBadge.innerText = '';
        }
    });
}

/**
 * Sends the notification about the number of unseen products, if the threshold
 * is reached and the repetition time has passed.
 * @param {number} _prodArrLength The number of the new entries
 * @param {number} _badgeCount The number that is currently shown in the badge
 */
function notifyAboutUnseenItems(_prodArrLength, _badgeCount) {
    // Threshold/cooldown gate for "new entries" notifications.
    if (
        SETTINGS.UnseenItemsNotificationThreshold <= 0 ||
        _prodArrLength < SETTINGS.UnseenItemsNotificationThreshold ||
        _badgeCount >= SETTINGS.UnseenItemsNotificationThreshold
    ) {
        return;
    }

    let _shouldNotify = true;
    if (SETTINGS.UnseenItemsNotificationRepitionMinutes > 0) {
        const _lastUnseenMS = Date.now() - (localStorage.getItem('AVE_LAST_UNSEEN_NOTIFICATION') || 0);
        const _lastUnseenMinutes = _lastUnseenMS / 1000 / 60;

        if (_lastUnseenMinutes < SETTINGS.UnseenItemsNotificationRepitionMinutes) {
            _shouldNotify = false;
        }
    }

    if (!_shouldNotify) return;

    localStorage.setItem('AVE_LAST_UNSEEN_NOTIFICATION', Date.now());

    if (SETTINGS.GotifyUrl) {
        gotifyNotification(
            translate('notifications', 'unseenItemsBody', `Es wurden ${_prodArrLength} neue Eintraege gefunden`, _prodArrLength)
        );
    }
    if (SETTINGS.EnableDesktopNotifikation) {
        desktopNotifikation(
            translate('notifications', 'unseenItemsTitle', `Amazon Vine Explorer - ${AVE_VERSION}`, AVE_VERSION),
            translate('notifications', 'unseenItemsBody', `Es wurden ${_prodArrLength} neue Eintraege gefunden`, _prodArrLength)
        );
    }
}

/**
 * Converts a keyword of the form "/pattern/flags" into a regular expression.
 * A keyword without the slashes returns undefined.
 * see https://stackoverflow.com/questions/874709/converting-user-input-string-to-regular-expression
 * @param {string} s The keyword
 * @returns {RegExp|undefined} The regular expression, if the keyword is one
 */
function stringToRegex(s) {
    const _match = s.match(/^\/(.*?)\/([gimsuy]*)$/);
    if (!_match) return undefined;
    const _flags = _match[2]
        .split('')
        .filter((i, p, arr) => arr.indexOf(i) === p)
        .join('');
    return new RegExp(_match[1], _flags);
}

/**
 * Normalizes a price of the user input to a number.
 *
 * The price can use the dot or the comma as the decimal separator, so that it
 * does not depend on the language of the user. If both separators are used,
 * the last one is the decimal separator and the others are thousand
 * separators, which are removed.
 *
 * @param {string|number} value The price of the user input
 * @returns {number|null} The price, or null if the input is not a valid price
 */
function normalizePriceInput(value) {
    const _text = String(value ?? '').trim();
    // Only digits, an optional sign and the separators are allowed.
    if (!/^[+-]?[\d.,]+$/.test(_text)) return null;

    const _lastDot = _text.lastIndexOf('.');
    const _lastComma = _text.lastIndexOf(',');
    let _normalized = _text;

    if (_lastDot >= 0 && _lastComma >= 0) {
        // Both separators are used: the last one is the decimal separator, the
        // others are thousand separators and are removed.
        const _decimalIndex = Math.max(_lastDot, _lastComma);
        const _integerPart = _text.slice(0, _decimalIndex).replace(/[.,]/g, '');
        const _fractionPart = _text.slice(_decimalIndex + 1);
        if (!/^\d+$/.test(_fractionPart)) return null;
        _normalized = `${_integerPart}.${_fractionPart}`;
    } else {
        // Only one kind of separator is used: it may only be used once, because
        // a thousand separator is not allowed.
        if ((_text.match(/[.,]/g) || []).length > 1) return null;
        _normalized = _text.replace(',', '.');
    }

    const _price = Number(_normalized);
    if (!Number.isFinite(_price)) return null;
    return _price;
}

/**
 * Replaces the abbreviations of the conditions of a keyword with the full words.
 *
 * The user can write "p>=10" instead of "price>=10", "c=kaffee" instead of
 * "category=kaffee" and "g=8" instead of "gotifyPriority=8". A keyword of the
 * settings is stored with the full words, so
 * that the list always shows them. The abbreviations are understood as well (see
 * parsePriceCondition(), parseCategoryCondition() and
 * parseGotifyPriorityCondition()), so that they work in the
 * search bar and in a keyword that was stored before.
 *
 * NOTE: Only a word that stands directly in front of the operator is replaced,
 * so that a keyword like "preis>=10" (the German word) stays a text.
 *
 * @param {string} text The keyword as it was entered
 * @returns {string} The keyword with the full words
 */
function aveExpandKeywordAbbreviations(text) {
    return String(text ?? '').replace(/\b([a-z]+)\s*(?=[=!<>])/gi, (_match, _word) => {
        if (aveIsConditionWord(_word, 'price')) return 'price';
        if (aveIsConditionWord(_word, 'category')) return 'category';
        if (aveIsConditionWord(_word, 'gotifyPriority')) return 'gotifyPriority';
        return _match;
    });
}

/**
 * Returns the names of all categories that are known.
 *
 * The main categories are read from the list of the categories (see
 * getVineCategoryParents(), it loads the list once and keeps it for a day). The sub
 * categories are known for the main categories that were opened once (see
 * getVineCategoryChildren()), they are used without a request.
 *
 * @returns {Promise<string[]>} The names of the categories
 */
async function aveGetCategoryNames() {
    const _names = [];
    try {
        for (const _parent of await getVineCategoryParents()) _names.push(_parent.name);
    } catch (error) {
        console.warn(`aveGetCategoryNames(): the list of the categories is not available: ${error}`);
    }

    const _children = readCategoryCache().children;
    for (const _pn of Object.keys(_children)) {
        for (const _child of _children[_pn].list || []) _names.push(_child.name);
    }
    return _names;
}

/**
 * Replaces the name of a condition for a category with the whole name.
 *
 * The user can write a part of the name (e.g. category=lebens). The setting stores
 * the whole name (category="Lebensmittel & Getränke"), so that the list of the
 * keywords shows which category is meant. The name is taken from the list of the
 * categories (see aveGetCategoryNames()), the first name that contains the typed
 * text wins. A text that matches nothing stays as it is.
 *
 * NOTE: Only the operators "=", "==", "!=" and "<>" are completed, because they
 * compare the name itself. A text behind "<" or ">" is a boundary of the alphabet
 * and not the name of a category (see matchCategoryConditions()).
 *
 * @param {string} text The keyword as it was entered
 * @param {string[]} names The names of the categories
 * @returns {string} The keyword with the whole names
 */
function aveExpandCategoryNames(text, names) {
    if (!Array.isArray(names) || names.length === 0) return String(text ?? '');

    return String(text ?? '').replace(/\b([a-z]+)\s*(==|!=|<>|=)\s*("[^"]*"|\S+)/gi, (_match, _word, _operator, _value) => {
        if (!aveIsConditionWord(_word, 'category')) return _match;

        const _typed = aveUnquoteKeywordPart(_value).toLowerCase();
        if (_typed.length === 0) return _match;

        const _name = names.find((name) => String(name).toLowerCase().includes(_typed));
        if (!_name) return _match;
        return `${_word}${_operator}"${_name}"`;
    });
}

/**
 * Splits a text into its words.
 *
 * A part in double quotes counts as one word, even if it contains spaces, so that a
 * verbatim string like "kaffee bohnen" stays together. The quotes are kept, so that
 * the caller can see which part is a verbatim string (see aveUnquoteKeywordPart()).
 *
 * @param {string} text The text to split
 * @returns {string[]} The words (without empty ones)
 */
function aveSplitQuotedWords(text) {
    const _words = [];
    let _current = '';
    let _inQuotes = false;

    for (const _character of String(text ?? '')) {
        if (_character === '"') {
            _inQuotes = !_inQuotes;
            _current += _character;
        } else if (!_inQuotes && /\s/.test(_character)) {
            if (_current.length > 0) _words.push(_current);
            _current = '';
        } else {
            _current += _character;
        }
    }

    if (_current.length > 0) _words.push(_current);
    return _words;
}

/**
 * Removes the double quotes around a part of a keyword.
 *
 * @param {string} part The part of a keyword, e.g. "kaffee bohnen"
 * @returns {string} The text without the quotes
 */
function aveUnquoteKeywordPart(part) {
    const _part = String(part ?? '');
    if (_part.length > 1 && _part.startsWith('"') && _part.endsWith('"')) return _part.slice(1, -1);
    return _part;
}

/**
 * Splits the text of a keyword into the words it needs and the words it must not
 * contain.
 *
 * A word with a leading minus is a negative term: the description of a product
 * matches only if it does **not** contain that text, e.g. "toaster -defekt". The
 * minus is not a part of the searched text, so it is removed, like the quotes of
 * a verbatim string. The words keep the order in which they were typed.
 *
 * @param {string} keyword The text of the keyword
 * @returns {{positive: string[], negative: string[]}} The words of the keyword
 */
function aveSplitKeywordWords(keyword) {
    const _positive = [];
    const _negative = [];

    for (const _word of aveSplitQuotedWords(keyword)) {
        const _isNegative = _word.length > 1 && _word.startsWith('-');
        const _text = aveUnquoteKeywordPart(_isNegative ? _word.slice(1) : _word);
        if (_text.length === 0) continue;
        if (_isNegative) _negative.push(_text);
        else _positive.push(_text);
    }
    return { positive: _positive, negative: _negative };
}

/**
 * Checks if a word is a shortening of the name of a field of a condition.
 *
 * Every shortening works: "p", "pr", "pri", "pric" and "price" as well as "c",
 * "ca", "cat", "cate" and so on up to "category" and "g", "go", "got", "goti" and
 * so on up to "gotifyPriority". That makes the conditions easier
 * to type, especially in a remote session where single keys get lost.
 *
 * @param {string} word The word to check (e.g. "p", "cat" or "g")
 * @param {string} [field] The name of the field, if only one of them is allowed
 * @returns {boolean} true if the word is a shortening of the name of the field
 */
function aveIsConditionWord(word, field = null) {
    const _word = String(word ?? '').toLowerCase();
    if (_word.length === 0) return false;
    if (field) return String(field).toLowerCase().startsWith(_word);
    return 'price'.startsWith(_word) || 'category'.startsWith(_word) || 'gotifypriority'.startsWith(_word);
}

/**
 * Parses a price condition of the keyword configuration.
 *
 * The format of a condition is "price <operator> <value>", the spaces are
 * optional, e.g. "price>=10" and "price >= 10" are the same. Every shortening of
 * the word is allowed, e.g. "p", "pr" or "pri" (see aveIsConditionWord()). The operator can
 * be "=" or "==" (one of the prices is equal), "!=" or "<>" (none of the prices
 * is equal), "<" or "<=" (the lowest price is lower), ">" or ">=" (the highest
 * price is higher).
 *
 * @param {string} text The text of the condition
 * @returns {object|null} The condition, or null if it is not valid
 */
function parsePriceCondition(text) {
    const _match = /^\s*([a-z]+)\s*(<=|>=|==|!=|<>|=|<|>)\s*(.+?)\s*$/i.exec(String(text ?? ''));
    if (!_match) return null;
    // NOTE: Every shortening of "price" is allowed (see aveIsConditionWord()).
    if (!aveIsConditionWord(_match[1], 'price')) return null;
    const _price = normalizePriceInput(_match[3]);
    if (_price === null) return null;
    return { op: _match[2], price: _price };
}

/**
 * Parses the keyword of the configuration.
 *
 * A keyword can contain price conditions, e.g.
 * "toaster price >= 10 price < 20", searches for a category, e.g.
 * "kaffee category=getränke", and names the priority of its Gotify message, e.g.
 * "toaster gotifyPriority=8". The text without the conditions is the keyword
 * itself, the conditions are checked against the prices and the category of the
 * product, the priority is used for the notification (see getGotifyPriority()).
 *
 * NOTE: A condition has to be a word of its own, the space between the name of
 * the field and the value is optional. Brackets are part of the text, so
 * "[price=0]" searches for that text and it is not a condition. The brackets are
 * hard to type in a remote session (AltGr) and they are not needed. The name of a
 * category is one word, so "category~kaffee tee" searches for the category
 * "kaffee" and for the text "tee".
 *
 * NOTE: A word with a leading minus is a negative term, the text of the keyword
 * must not contain it (e.g. "toaster -defekt", see matchesKeyword()). A keyword
 * that only has negative terms is reported as not valid, because it would match
 * almost every product. Such a keyword can never match.
 *
 * @param {string} config The keyword of the configuration
 * @returns {{keyword: string, conditions: object[], categories: object[], gotifyPriority: number|null, valid: boolean}} The parsed keyword
 */
function parseKeywordConfig(config) {
    const _text = String(config ?? '');
    const _result = { keyword: _text, conditions: [], categories: [], gotifyPriority: null, valid: true };

    /**
     * Marks a keyword that only has words with a minus as not valid.
     *
     * @param {string} keyword The text of the keyword, without the conditions
     */
    const _checkNegativeOnly = (keyword) => {
        // NOTE: Such a keyword would match almost every product, because nothing of
        // the text has to occur. At least one word without a minus is needed.
        const _terms = aveSplitKeywordWords(keyword);
        if (_terms.negative.length === 0 || _terms.positive.length > 0) return;
        _result.valid = false;
        console.warn(`The keyword "${_text}" has only words with a minus and can never match.`);
    };

    // NOTE: Only a keyword with a condition is parsed. The keywords can be regular
    // expressions and they can contain the name of a field, so it is checked if a
    // field name stands directly in front of an operator. The field names can be
    // shortened (see aveExpandKeywordAbbreviations()).
    const _start = /\b([a-z]+)\s*(?=[=!<>])/i.exec(_text);
    if (!_start || !aveIsConditionWord(_start[1])) {
        _checkNegativeOnly(_text);
        return _result;
    }

    // NOTE: A condition is a word of its own, the spaces around the operator are
    // optional ("price>=10" and "price >= 10" are the same). A condition of up to
    // three words is read, because of those spaces. The words that are no
    // condition stay in the keyword, so that a keyword like
    // "toaster price > 100 white" keeps the text "toaster white" without extra
    // spaces. The brackets are part of the text, so "[price=0]" is no condition.
    const _conditions = [];
    const _categories = [];
    const _keywordWords = [];
    // NOTE: The priority of the message is the last condition that was read, a
    // keyword with two of them uses the second one.
    let _gotifyPriority = null;
    // NOTE: A part in double quotes is one word, so that a verbatim string like
    // "kaffee bohnen" stays together (see aveSplitQuotedWords()).
    const _words = aveSplitQuotedWords(_text);

    /**
     * Reads a condition from the words of the keyword.
     * @param {number} index The position of the first word
     * @returns {{count: number, condition: object|null, category: object|null, priority: object|null}|null} The condition and its number of words
     */
    const _readCondition = (index) => {
        for (let count = 1; count <= 3 && index + count <= _words.length; count++) {
            const _condition = parsePriceCondition(_words.slice(index, index + count).join(' '));
            if (_condition) return { count, condition: _condition, category: null, priority: null };
        }

        // The name of a category is one word ("category=kaffee") or the operator
        // is written with spaces ("category = kaffee").
        for (const count of [1, 3]) {
            if (index + count > _words.length) continue;
            const _category = parseCategoryCondition(_words.slice(index, index + count).join(' '));
            if (_category) return { count, condition: null, category: _category, priority: null };
        }

        // The priority of the message is one word ("gotifyPriority=8") or the
        // operator is written with spaces ("gotifyPriority = 8").
        for (const count of [1, 3]) {
            if (index + count > _words.length) continue;
            const _priority = parseGotifyPriorityCondition(_words.slice(index, index + count).join(' '));
            if (_priority) return { count, condition: null, category: null, priority: _priority };
        }
        return null;
    };

    for (let i = 0; i < _words.length; i++) {
        const _found = _readCondition(i);
        if (!_found) {
            _keywordWords.push(_words[i]);
            continue;
        }
        if (_found.condition) _conditions.push(_found.condition);
        if (_found.category) _categories.push(_found.category);
        if (_found.priority) _gotifyPriority = _found.priority.priority;
        i += _found.count - 1;
    }

    const _keyword = _keywordWords.join(' ');

    // NOTE: A word that names a field and cannot be read as a condition makes the
    // keyword invalid, so that a typo does not silently search for a text.
    const _broken = _keyword.match(/(?:^|\s)([a-z]+)\s*(?=[=!<>])/gi) || [];
    // NOTE: The leading space is part of the match, so it is cut off before the check.
    if (_broken.some((candidate) => aveIsConditionWord(candidate.trim()))) {
        _result.valid = false;
        console.warn(`The condition of the keyword "${_text}" is not valid.`);
    }

    _checkNegativeOnly(_keyword);

    _result.keyword = _keyword;
    _result.conditions = _conditions;
    _result.categories = _categories;
    _result.gotifyPriority = _gotifyPriority;
    return _result;
}

/**
 * Parses a category condition of the keyword configuration.
 *
 * The format of a condition is "category<operator>name", the spaces are optional,
 * e.g. "category=kaffee". Every shortening of the word "category" is allowed, e.g.
 * "c", "ca" or "cat" (see aveIsConditionWord()).
 *
 * NOTE: The operators are the same as the ones of a price condition (see
 * parsePriceCondition()): "=" or "==" (the name of the category is exactly the text),
 * "!=" or "<>" (it is not), "<" or "<=" (the name stands before the text in the
 * alphabet) and ">" or ">=" (it stands behind it). The operator "~" of the older
 * versions is not used any more.
 *
 * NOTE: A name in double quotes can contain spaces, e.g. category="kaffee tee".
 *
 * @param {string} text The text of the condition
 * @returns {object|null} The condition, or null if it is not valid
 */
function parseCategoryCondition(text) {
    const _match = /^\s*([a-z]+)\s*(<=|>=|==|!=|<>|=|<|>)\s*(.+?)\s*$/i.exec(String(text ?? ''));
    if (!_match) return null;
    // NOTE: Every shortening of "category" is allowed (see aveIsConditionWord()).
    if (!aveIsConditionWord(_match[1], 'category')) return null;

    const _text = aveUnquoteKeywordPart(_match[3]).toLowerCase();
    if (_text.length === 0) return null;
    return { op: _match[2], text: _text };
}

/**
 * Parses a condition for the priority of the Gotify message of a keyword.
 *
 * The format of a condition is "gotifyPriority=<value>", the spaces around the
 * operator are optional, e.g. "gotifyPriority=8" and "gotifyPriority = 8" are the
 * same. Every shortening of the word is allowed, e.g. "g", "go" or "got" (see
 * aveIsConditionWord()).
 *
 * NOTE: The operator is "=" and nothing else: the condition assigns the priority,
 * it does not compare it, so "gotifyPriority==8" and "gotifyPriority!=8" are not
 * valid. The value is a whole number on the scale of Gotify (0 to 10). Without the
 * condition the messages are sent with the priority of the settings (see
 * getGotifyPriority()).
 *
 * @param {string} text The text of the condition
 * @returns {{priority: number}|null} The condition, or null if it is not valid
 */
function parseGotifyPriorityCondition(text) {
    const _match = /^\s*([a-z]+)\s*=\s*(.+?)\s*$/i.exec(String(text ?? ''));
    if (!_match) return null;
    // NOTE: Every shortening of "gotifyPriority" is allowed (see aveIsConditionWord()).
    if (!aveIsConditionWord(_match[1], 'gotifyPriority')) return null;

    // NOTE: Only a plain number is a priority, so "8.5", "-1" and "=8" (from
    // "gotifyPriority==8") are not valid and the keyword is reported as broken (see
    // parseKeywordConfig()).
    // NOTE: The operator is a part of the regular expression and not a group, so the
    // value is the second group.
    const _value = String(_match[2]).trim();
    if (!/^\d+$/.test(_value)) return null;

    const _priority = Number.parseInt(_value, 10);
    if (_priority < GOTIFY_PRIORITY_MIN || _priority > GOTIFY_PRIORITY_MAX) return null;
    return { priority: _priority };
}

/**
 * Checks the price conditions of a keyword against the prices of a product.
 *
 * The prices are loaded, if the keyword has price conditions and they are not
 * known yet.
 *
 * NOTE: The prices are loaded, even if the setting EnableDetailsOnFavorite is
 * switched off. The setting decides only, if the prices of a product without
 * price conditions are loaded.
 *
 * @param {object} entry The parsed keyword
 * @param {Product} prod The product to check
 * @param {string} currKey The keyword of the settings (for the messages)
 * @returns {Promise<boolean>} true if there are no conditions or all of them match
 */
async function matchesPriceConditions(entry, prod, currKey) {
    if (entry.conditions.length === 0) return true;

    await loadProductDetails(prod);
    const _prices = getTaxPrices(prod);
    if (matchPriceConditions(entry.conditions, _prices)) return true;

    if (SETTINGS.DebugLevel > 1)
        console.log(`matchesPriceConditions(): The price conditions of "${currKey}" do not match the prices: ${JSON.stringify(_prices)}`);
    return false;
}

/**
 * Builds the lines that name the reasons for a notification.
 *
 * A product can match the text of a keyword, the price conditions and a search
 * for a category. Every kind of match gets its own line, so a notification shows
 * up to three lines:
 *
 *   Keyword-Treffer: <keyword>
 *   Preis-Treffer: <price>
 *   Kategorie-Treffer: <name of the category>
 *
 * @param {object} entry The parsed keyword of the settings
 * @param {Product} prod The product of the notification
 * @param {string} [categoryText] The name of the category of the product
 * @returns {string[]} The lines in the order of the notification
 */
function formatMatchLines(entry, prod, categoryText = '') {
    const _lines = [];

    if (entry.keyword) {
        _lines.push(translate('notifications', 'keywordMatch', `Keyword-Treffer: ${entry.keyword}`, entry.keyword));
    }

    // NOTE: The prices are known, because the conditions were checked before the
    // notification is sent (matchesPriceConditions()).
    if (entry.conditions.length > 0) {
        const _price = formatTaxPrize(prod);
        _lines.push(translate('notifications', 'priceMatch', `Preis-Treffer: ${_price}`, _price));
    }

    if (entry.categories.length > 0 && categoryText) {
        _lines.push(translate('notifications', 'categoryMatch', `Kategorie-Treffer: ${categoryText}`, categoryText));
    }

    return _lines;
}

/**
 * Checks if the text and the category conditions of a keyword match a product.
 *
 * @param {object} entry The parsed keyword
 * @param {string} descFull The description of the product in lower case
 * @param {string} categoryText The name of the category of the product
 * @returns {boolean} true if the entry matches
 */
function matchesKeywordEntry(entry, descFull, categoryText) {
    // The text of the keyword has to match, if the entry has one.
    if (entry.keyword && !matchesKeyword(descFull, entry.keyword)) return false;

    // The category of the product has to match as well.
    if (entry.categories.length > 0 && !matchCategoryConditions(entry.categories, categoryText)) return false;

    return true;
}

/**
 * Checks the category conditions of a keyword against the category of a product.
 *
 * A product has one category. The text of the page can be a path of more than one
 * name ("Lebensmittel & Getränke > Getränke, Kaffee & Tee", see
 * getPageCategoryText()), the category of the product is the last name of it.
 *
 * The operators are the same as the ones of a price condition (see
 * parsePriceCondition()): "=" or "==" (the name of the category is exactly the text),
 * "!=" or "<>" (it is not), "<" or "<=" (the name stands before the text in the
 * alphabet) and ">" or ">=" (it stands behind it).
 *
 * NOTE: The category of a product is only known when it was seen on a page of a
 * category (e.g. by the turbo scan). A product whose category is not known can
 * not fulfil a category condition.
 *
 * @param {object[]} categories The conditions of the keyword
 * @param {string} categoryText The name of the category of the product
 * @returns {boolean} true if all conditions are fulfilled
 */
function matchCategoryConditions(categories, categoryText) {
    if (typeof categoryText !== 'string' || categoryText.length === 0) return false;

    const _parts = categoryText
        .toLowerCase()
        .split('>')
        .map((name) => name.trim())
        .filter((name) => name.length > 0);
    if (_parts.length === 0) return false;
    const _name = _parts[_parts.length - 1];

    for (const _category of categories) {
        switch (_category.op) {
            case '=':
            case '==':
                if (_name !== _category.text) return false;
                break;
            case '!=':
            case '<>':
                if (_name === _category.text) return false;
                break;
            case '<':
                if (!(_name < _category.text)) return false;
                break;
            case '<=':
                if (!(_name <= _category.text)) return false;
                break;
            case '>':
                if (!(_name > _category.text)) return false;
                break;
            case '>=':
                if (!(_name >= _category.text)) return false;
                break;
            default:
                return false;
        }
    }
    return true;
}

/**
 * Checks the price conditions of a keyword against the prices of a product.
 *
 * @param {object[]} conditions The conditions of the keyword
 * @param {number[]} prices The prices of the product
 * @returns {boolean} true if all conditions are fulfilled
 */
function matchPriceConditions(conditions, prices) {
    // Without a known price the conditions can not be checked.
    if (!Array.isArray(prices) || prices.length === 0) return false;

    const _minPrize = Math.min(...prices);
    const _maxPrize = Math.max(...prices);

    for (const _condition of conditions) {
        switch (_condition.op) {
            case '=':
            case '==':
                if (!prices.includes(_condition.price)) return false;
                break;
            case '!=':
            case '<>':
                if (prices.includes(_condition.price)) return false;
                break;
            case '<':
                if (!(_minPrize < _condition.price)) return false;
                break;
            case '<=':
                if (!(_minPrize <= _condition.price)) return false;
                break;
            case '>':
                if (!(_maxPrize > _condition.price)) return false;
                break;
            case '>=':
                if (!(_maxPrize >= _condition.price)) return false;
                break;
            default:
                return false;
        }
    }
    return true;
}

/**
 * Searches a keyword in the description of a product and sends the
 * notifications if the keyword was found.
 *
 * A keyword can contain price conditions. The steps of the search are:
 *   1. the keyword of the configuration is matched with the description
 *   2. the prices are loaded, if the keyword has price conditions
 *   3. the price conditions are checked with the prices of the product
 *   4. the actions are executed (notification and favorite)
 *
 * NOTE: The prices are only loaded after a successful keyword match. A keyword
 * that only has price conditions and no keyword text never matches, so the
 * prices are never loaded for it.
 *
 * NOTE: The prices of the product are loaded before the notifications are
 * sent, so that the price is known, when the notification arrives.
 *
 * @param {Product} _prod The product to check
 * @param {string[]} _configKeyWords The keywords to search for
 * @returns {Promise<boolean>} true if a keyword was found
 */
async function checkKeywordsForProduct(_prod, _configKeyWords, categoryText = '') {
    const _descFull = _prod.description_full.toLowerCase();

    if (_prod.isNotified) {
        if (SETTINGS.DebugLevel > 1)
            console.log(`checkKeywordsForProduct(): Skipping the product which was already notified: ${_descFull}`);
        return false;
    }

    if (SETTINGS.DebugLevel > 1)
        console.log(`checkKeywordsForProduct(): Search the description of the product: ${_descFull} for keys: `, _configKeyWords);
    const _configkeyWordsLength = _configKeyWords.length;

    for (let j = 0; j < _configkeyWordsLength; j++) {
        const _currKey = _configKeyWords[j].toLowerCase();
        const _entry = parseKeywordConfig(_currKey);
        if (!_entry.valid) continue;

        // NOTE: A keyword or a search for a category is needed. An entry that only
        // has price conditions can never match.
        if (!_entry.keyword && _entry.categories.length === 0) {
            console.warn(`The keyword "${_currKey}" has no keyword and no category next to its price conditions and can never match.`);
            continue;
        }

        if (!matchesKeywordEntry(_entry, _descFull, categoryText)) {
            if (SETTINGS.DebugLevel > 1) console.log(`checkKeywordsForProduct(): "${_currKey}" does not match the text or the category`);
            continue;
        }

        // The keyword matched. Only now the prices are loaded, if the keyword has
        // price conditions. The conditions are checked with the prices.
        if (!(await matchesPriceConditions(_entry, _prod, _currKey))) continue;

        _prod.isNotified = true;
        const _markedAsFavorite = SETTINGS.EnableAutoMarkFavorite;
        if (_markedAsFavorite) {
            _prod.isFav = 1;
        }
        // NOTE: The product is saved before the prices are loaded, so that it
        // is not notified twice, if the search runs again in the meantime.
        await database.update(_prod).catch((error) => {
            console.error(`Could not save the notified product ${_prod.id}: ${error}`);
        });

        // The details of a product that became a favorite are loaded before the
        // notification is sent, so that the price information is available. The
        // requests are queued, because Amazon blocks the account temporarily if
        // too many requests are made in a short time.
        if (_markedAsFavorite) {
            try {
                await loadProductDetailsIfEnabled(_prod);
            } catch (error) {
                console.error(`Could not load the details of the product ${_prod.id}: ${error}`);
            }
        }

        // The reasons for the match are shown in the notifications, one line per
        // kind of match (the keyword, the price and the category).
        const _matchLines = formatMatchLines(_entry, _prod, categoryText);

        if (SETTINGS.EnableDesktopNotifikation) {
            // NOTE: The reasons for the notification stand before the description
            // of the product, one line per kind of match.
            desktopNotifikation(
                `Amazon Vine Explorer - ${AVE_VERSION}`,
                `${_matchLines.join('\n')}\n${_prod.description_full}`,
                fixProductImageUrl(_prod.data_img_url),
                true,
                function (event) {
                    event.preventDefault();
                    window.open(getProductTargetUrl(_prod), '_blank');
                }
            );
        }
        if (SETTINGS.GotifyUrl) {
            // NOTE: The reasons for the match stand before the description of the
            // product, like in the desktop notification. The priority of the message
            // is the one that the keyword named, if it named one. The image of the
            // message is a link to the same address that a click on the desktop
            // notification opens (see getProductTargetUrl()), so that a click in the
            // Gotify app opens the window with the details of the product and not the
            // page of the product.
            gotifyNotification(
                `[![](${fixProductImageUrl(_prod.data_img_url)})](${getProductTargetUrl(_prod)})  \n${_matchLines.join('  \n')}  \n${_prod.description_full}`,
                _prod,
                _entry.gotifyPriority
            );
        }
        return true;
    }
    return false;
}

/**
 * Checks if a keyword matches the description of a product.
 *
 * A keyword that is a regular expression (e.g. "/toaster/i") is tested as it
 * is. A keyword with several words matches if **all** of its words appear in the
 * description, the order of the words and the distance between them do not
 * matter. Every word can be a regular expression as well, e.g.
 * "toaster -/defekt|kaputt/i".
 *
 * NOTE: A word with a leading minus must **not** appear in the description, e.g.
 * "toaster -defekt" matches a toaster without the word "defekt". A keyword that
 * only has words with a minus would match almost every product, so it never
 * matches (see parseKeywordConfig()).
 *
 * @param {string} descFull The description of the product in lower case
 * @param {string} keyword The keyword of the settings in lower case
 * @returns {boolean} true if the keyword matches
 */
function matchesKeyword(descFull, keyword) {
    const _regExp = stringToRegex(keyword);
    if (_regExp !== undefined) {
        if (SETTINGS.DebugLevel > 1) console.log(`matchesKeyword(): Search the description for the regular expression: ${_regExp}`);
        return _regExp.test(descFull);
    }

    // NOTE: A part in double quotes is a verbatim string and has to occur with its
    // spaces: "a b" does not match the text "a x b". Without the quotes every word
    // has to occur somewhere in the text, the order does not matter. A word with a
    // leading minus must not occur (see aveSplitKeywordWords()).
    const _terms = aveSplitKeywordWords(keyword);

    // NOTE: Only words with a minus would match almost every product (see
    // parseKeywordConfig(), which reports such a keyword as not valid).
    if (_terms.positive.length === 0) {
        if (SETTINGS.DebugLevel > 1)
            console.warn(`matchesKeyword(): The keyword "${keyword}" has only words with a minus and can never match.`);
        return false;
    }

    // NOTE: Every word can be a regular expression as well, so the same test is
    // used for the words with and without a minus.
    const _matches = (part) => {
        const _partRegExp = stringToRegex(part);
        if (_partRegExp !== undefined) return _partRegExp.test(descFull);
        return descFull.includes(part);
    };

    if (SETTINGS.DebugLevel > 1) console.log(`matchesKeyword(): Search the description for the keyword: ${keyword}`);
    if (!_terms.positive.every(_matches)) return false;
    return !_terms.negative.some(_matches);
}

/**
 * Returns the name of the category of a page.
 *
 * The category is only in the side bar of the page, it is not stored with the
 * product. A page of the all items list has no category, so the result is empty.
 *
 * @param {Document} doc The document of the page
 * @returns {string} The name of the category, or an empty string
 */
function getPageCategoryText(doc) {
    if (!doc || typeof doc.querySelectorAll !== 'function') return '';

    const _selected = doc.querySelectorAll('#vvp-browse-nodes-container a.selectedNode');
    const _names = [];
    for (const _node of _selected) {
        const _name = String(_node.textContent).trim();
        if (_name) _names.push(_name);
    }
    return _names.join(' > ');
}

/**
 * Checks if the keywords of the settings contain a search for a category.
 *
 * @returns {boolean} true if at least one keyword has a category condition
 */
function hasCategoryCondition() {
    const _keywords = Array.isArray(SETTINGS.DesktopNotifikationKeywords) ? SETTINGS.DesktopNotifikationKeywords : [];
    const _key = JSON.stringify(_keywords);

    // The result is cached, because it is asked for every product of a page.
    if (categoryConditionCache.key !== _key) {
        categoryConditionCache = {
            key: _key,
            result: _keywords.some((keyword) => parseKeywordConfig(String(keyword).toLowerCase()).categories.length > 0)
        };
    }
    return categoryConditionCache.result;
}

/**
 * Remembers a product for the search of the keywords.
 *
 * A product that is new is checked once, as soon as the search runs. It is called
 * at the two places that add a product to the database (the tile of the page and
 * the page of the background scan).
 *
 * NOTE: A product that is already in the database was checked before its category
 * was known (the background scan does not show a category). It is checked once
 * more when its category becomes known and the keywords contain a search for a
 * category, so that such a search can match it after all.
 *
 * @param {Product} prod The product that was added to the database
 * @param {string} [categoryText] The name of the category of the page
 */
function addProductToKeywordSearch(prod, categoryText = '') {
    if (!prod) return;

    if (prod.gotFromDB) {
        if (!categoryText || prod.isNotified) return;
        if (categoryCheckedProducts.has(prod.id)) return;
        if (!hasCategoryCondition()) return;

        categoryCheckedProducts.add(prod.id);
        // NOTE: The search has to run for this product, so it is remembered like a
        // new product.
        newProductWasAdded = true;
    }

    productsToCheckForKeywords.push({ prod: prod, categoryText: categoryText });
}

/**
 * Searches the keywords in the given products and sends the notifications.
 *
 * NOTE: The search is expensive, because every product is checked against every
 * keyword. It only receives the products that were just added to the database
 * (see addProductToKeywordSearch()), so that no product is checked twice and the
 * details of a product are requested at most once.
 *
 * @param {Product[]} _prodArr The products to check
 * @returns {Promise<boolean>} true if at least one product was notified
 */
async function searchKeywordsInProducts(_prodArr) {
    if (
        !(SETTINGS.EnableDesktopNotifikation || SETTINGS.EnableAutoMarkFavorite || SETTINGS.GotifyUrl) ||
        !SETTINGS.DesktopNotifikationKeywords?.length
    ) {
        return false;
    }

    if (SETTINGS.DebugLevel > 1) console.log(`searchKeywordsInProducts(): Search the products for the keywords`);

    const _configKeyWords = SETTINGS.DesktopNotifikationKeywords;
    let _notifyed = false;

    for (let i = 0; i < _prodArr.length; i++) {
        const _entry = _prodArr[i];
        // NOTE: The product is awaited, because the prices are loaded before
        // its notification is sent.
        if (await checkKeywordsForProduct(_entry.prod, _configKeyWords, _entry.categoryText)) {
            _notifyed = true;
        }
    }
    return _notifyed;
}

/**
 * Sends the notification about the number of new products, if the delay
 * between the notifications has passed.
 * @param {number} _prodArrLength The number of the new entries
 * @param {boolean} _notifyed true, if a product was already notified
 */
function notifyAboutNewProducts(_prodArrLength, _notifyed) {
    if (!SETTINGS.EnableDesktopNotifikation || SETTINGS.DesktopNotifikationDelay <= 0 || _notifyed) return;
    if (_prodArrLength <= oldCountOfNewItems) return;
    if (unixTimeStamp() - lastDesktopNotifikationTimestamp < SETTINGS.DesktopNotifikationDelay) return;

    oldCountOfNewItems = _prodArrLength;
    lastDesktopNotifikationTimestamp = unixTimeStamp();

    desktopNotifikation(`Amazon Vine Explorer - ${AVE_VERSION}`, `Es wurden ${_prodArrLength} neue Vine Produkte gefunden`);
}

/**
 * Update the "new entries" badge and trigger threshold notifications.
 */
function processNewItems() {
    if (SETTINGS.DebugLevel > 1) console.log('Called processNewItems()');

    // The search for the keywords is expensive, because every product is checked
    // against every keyword. It is only done if a product was really added and
    // not after every update of an existing product (e.g. after every timestamp
    // update of the background scan). The products that were added since the last
    // search are taken out of the list, so that no product is checked twice.
    const _checkForKeywords = newProductWasAdded;
    newProductWasAdded = false;
    const _productsToCheck = productsToCheckForKeywords.splice(0);

    database.getNewEntries().then(async (prodArr) => {
        const _btnBadge = document.getElementById('ave-new-items-btn-badge');
        const _pageTitle = document.title.replace(/^[^|]*\|/, '').trim();
        const _prodArrLength = prodArr.length;
        if (SETTINGS.DebugLevel > 1) console.log(`processNewItems(): Got Database Response: ${_prodArrLength} New Items`);

        if (_prodArrLength > 0) {
            const _badgeCount = parseInt(_btnBadge && _btnBadge.innerText ? _btnBadge.innerText : '0', 10) || 0;
            notifyAboutUnseenItems(_prodArrLength, _badgeCount);

            _btnBadge.style.display = 'inline-block';
            _btnBadge.innerText = _prodArrLength;
            document.title = `${_prodArrLength} | ${_pageTitle}`;
        } else {
            _btnBadge.style.display = 'none';
            _btnBadge.innerText = '';
            document.title = `${_pageTitle}`;
        }

        // NOTE: The search is awaited, because the notifications of the keyword
        // matches are sent after the prices of the products were loaded.
        const _notifyed = _checkForKeywords ? await searchKeywordsInProducts(_productsToCheck) : false;
        notifyAboutNewProducts(_prodArrLength, _notifyed);
    });
}

/**
 * Builds the address that opens the details of a product.
 *
 * The page of the products opens the window with the details when the parameter
 * "vine-data" names a product. This is the click target of the desktop
 * notifications - the notification about a real product and the test message of
 * the settings use the same address.
 *
 * @param {object} prod The product
 * @returns {string} The address with the encoded data of the product
 */
function getProductTargetUrl(prod) {
    const _data = {
        asin: prod.data_asin,
        isParentAsin: prod.data_asin_is_parent,
        recommendationId: prod.data_recommendation_id,
        tax: prod.data_estimated_tax
    };
    return `${window.location.origin}/vine/vine-items?vine-data=${encodeURIComponent(JSON.stringify(_data))}`;
}

// NOTE: 'desktopNotifikation' and all related settings use the misspelling
//   'Notifikation' instead of 'Notification'. The spelling is consistent across
//   globals.js and VineExplorer.user.js and is part of the public settings API,
//   so it is kept to avoid breaking existing user configurations.
/**
 * Sends a desktop notification of the browser.
 *
 * @param {string} title The title of the notification
 * @param {string} message The text of the notification
 * @param {string|null} image The icon of the notification
 * @param {boolean|null} requireInteraction true, if the notification has to stay
 *                                        until the user clicks on it
 * @param {function} onClick The function that is called on a click
 */
function desktopNotifikation(title, message, image = null, requireInteraction = null, onClick = () => {}) {
    // NOTE: The images are loaded from the main branch of the repository of the
    //   project. They are not changed any more, so the main branch is enough.
    const _imageBaseUrl = 'https://raw.githubusercontent.com/deburau/AmazonVineExplorer/main/';
    const _vineLogo = `${_imageBaseUrl}vine_logo.png`;
    const _vineLogoImp = `${_imageBaseUrl}vine_logo_important.png`;
    const _defaultImage = `${_imageBaseUrl}vine_logo_notification_image.png`;

    if (Notification.permission === 'granted') {
        const _notification = new Notification(title, {
            body: message,
            icon: !requireInteraction ? _vineLogo : _vineLogoImp,
            image: image || _defaultImage,
            tag: requireInteraction ? `ave-notify-${Math.round(Math.random() * 10000000)}` : 'ave-notify',
            requireInteraction: requireInteraction
        });

        _notification.onclick = onClick;
    } else {
        Notification.requestPermission().then(function (permission) {
            if (permission === 'granted') {
                console.log('Berechtigung für Benachrichtigungen erhalten!');
                // NOTE: The arguments are given to the second call as well, so that
                // the notification looks the same in both cases.
                desktopNotifikation(title, message, image, requireInteraction, onClick);
            }
        });
    }
}

/** The lowest and the highest priority that Gotify accepts (0 to 10). */
const GOTIFY_PRIORITY_MIN = 0;
const GOTIFY_PRIORITY_MAX = 10;
/** The priority that is used, if neither the keyword nor the setting names one. */
const GOTIFY_PRIORITY_DEFAULT = 5;

/**
 * Returns the priority of a Gotify message.
 *
 * A keyword can name the priority of its own notification (see
 * parseGotifyPriorityCondition()). Without it the messages are sent with the
 * priority of the settings (GotifyPriority).
 *
 * NOTE: A value that is not on the scale of Gotify (0 to 10) is replaced by the
 * default, so that a broken setting does not stop the notifications.
 *
 * @param {number|null} [priority] The priority that the keyword named
 * @returns {number} The priority of the message
 */
function getGotifyPriority(priority = null) {
    const _value = priority === null || priority === undefined || priority === '' ? SETTINGS.GotifyPriority : priority;
    const _priority = Number.parseInt(_value, 10);
    if (!Number.isInteger(_priority) || _priority < GOTIFY_PRIORITY_MIN || _priority > GOTIFY_PRIORITY_MAX) {
        if (SETTINGS.DebugLevel > 1)
            console.log(`getGotifyPriority(): "${_value}" is not a priority between 0 and 10, the default is used`);
        return GOTIFY_PRIORITY_DEFAULT;
    }
    return _priority;
}

/**
 * Sends a notification to the Gotify server.
 *
 * @param {string} message The text of the notification
 * @param {Product} [prod] The product, if the notification belongs to one
 * @param {number|null} [priority] The priority of the message, if the keyword named one
 */
function gotifyNotification(message, prod = null, priority = null) {
    const url = SETTINGS.GotifyUrl + 'message?token=' + SETTINGS.GotifyToken;
    // NOTE: Without a priority of the keyword the value of the settings is used.
    const _priority = getGotifyPriority(priority);
    const bodyFormData = prod
        ? {
              title: `Amazon Vine Explorer - ${AVE_VERSION}`,
              message: message,
              priority: _priority,
              extras: {
                  'client::display': {
                      contentType: 'text/markdown'
                  },
                  'client::notification': {
                      // NOTE: The target is the address of the desktop notifications,
                      // so that a click in the Gotify app opens the same window with the
                      // details of the product (see getProductTargetUrl()).
                      click: { url: getProductTargetUrl(prod) },
                      bigImageUrl: fixProductImageUrl(prod.data_img_url)
                  }
              }
          }
        : {
              title: `Amazon Vine Explorer - ${AVE_VERSION}`,
              message: message,
              priority: _priority,
              extras: {
                  'client::display': {
                      contentType: 'text/markdown'
                  }
              }
          };
    console.log('bodyFormData:', JSON.stringify(bodyFormData));
    GM.xmlHttpRequest({
        method: 'POST',
        url: url,
        data: JSON.stringify(bodyFormData),
        headers: {
            'Content-Type': 'application/json'
        },
        onload: function (response) {
            console.log('Response:', response.responseText);
        },
        onerror: function (err) {
            console.error('Error:', err);
        }
    });
}

/**
 * Sends a test message to the Gotify server.
 *
 * The message is sent with the priority of the settings (GotifyPriority), so that
 * the button shows which priority the messages of the notifications have (see
 * getGotifyPriority()).
 *
 * The test uses the product of the database that was seen last, so that the text,
 * the image and the target of a click are the same as in the message about a real
 * product. The first line of the message says that the message is a test - it stands
 * where the lines of the matches stand in a real message. Without a product in the
 * database the message is the plain test line.
 *
 * @returns {Promise<boolean>} true if the message was sent
 */
async function sendGotifyTestMessage() {
    if (!SETTINGS.GotifyUrl || !SETTINGS.GotifyToken) {
        console.warn('sendGotifyTestMessage(): the address or the token of the Gotify server is missing.');
        return false;
    }

    const _testLine = translate(
        'notifications',
        'gotifyTestMessage',
        `Test message of Amazon Vine Explorer ${AVE_VERSION} - this is not a real match`,
        AVE_VERSION
    );
    const _prod = await getNewestProductOfDatabase();
    const _image = _prod && _prod.data_img_url ? fixProductImageUrl(_prod.data_img_url) : null;
    // NOTE: gotifyNotification() takes the target and the big image of the message
    //   from the product, so it only gets one with an image (the target is built from
    //   the data of the product, see getProductTargetUrl()).
    const _prodForTarget = _prod && _prod.data_img_url ? _prod : null;
    const _imageMarkdown = _image ? `[![](${_image})](${getProductTargetUrl(_prod)})  \n` : '';
    const _message = _prod ? `${_imageMarkdown}${_testLine}  \n${_prod.description_full}` : _testLine;

    console.log(
        `sendGotifyTestMessage(): sending "${_testLine}" with the priority ${getGotifyPriority()}${
            _prod ? ` and the product ${_prod.data_asin}` : ' without a product'
        }`
    );
    gotifyNotification(_message, _prodForTarget, getGotifyPriority());
    return true;
}

/**
 * Reads the product of the database that was seen last.
 *
 * The product with the highest "ts_lastSeen" is the product of the last scan. The test
 * messages of the desktop notifications and of Gotify use it, because its
 * description, its image and its click target are available.
 *
 * @returns {Promise<object|null>} The product or null, if the database is empty or
 *   the products can not be read
 */
async function getNewestProductOfDatabase() {
    try {
        const _products = await database.getAll();
        if (!Array.isArray(_products) || _products.length === 0) return null;

        let _newest = null;
        let _newestTs = -1;
        for (const _prod of _products) {
            const _ts = Number(_prod?.ts_lastSeen) || 0;
            if (_ts > _newestTs) {
                _newest = _prod;
                _newestTs = _ts;
            }
        }
        return _newest;
    } catch (error) {
        console.error(`getNewestProductOfDatabase(): could not read the products: ${error}`);
        return null;
    }
}

/**
 * Sends a test notification to the desktop.
 *
 * The click on the button of the setting is the user action that the browsers need
 * for the permission: Chrome and Brave ignore the request of a page that was not
 * clicked, so a test without the click shows nothing.
 *
 * The test uses the product of the database that was seen last, so that the text,
 * the image and the click target are the same as in the notification about a real
 * product. The first line of the message says that the notification is a test - it
 * stands where the lines of the matches stand in a real notification. Without a
 * product in the database the message has no description, no image of a product and
 * no click target.
 *
 * @returns {Promise<boolean>} true if the test was sent
 */
async function sendDesktopTestMessage() {
    if (typeof Notification === 'undefined') {
        console.warn('sendDesktopTestMessage(): the browser does not support notifications.');
        return false;
    }

    // NOTE: The request of the permission has to start in the click itself: Chrome
    //   and Brave ignore it when an await stands between the click and the request,
    //   so the promise is created here, before the product is loaded.
    const _permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (_permission !== 'granted') {
        console.warn(`sendDesktopTestMessage(): the permission is "${_permission}". Allow the notifications for this page and try again.`);
        return false;
    }

    const _testLine = translate(
        'notifications',
        'desktopTestMessage',
        `Test message of Amazon Vine Explorer ${AVE_VERSION} - this is not a real match`,
        AVE_VERSION
    );
    const _prod = await getNewestProductOfDatabase();
    const _message = _prod ? `${_testLine}\n${_prod.description_full}` : _testLine;
    const _image = _prod && _prod.data_img_url ? fixProductImageUrl(_prod.data_img_url) : null;
    const _onClick = _prod
        ? (event) => {
              event.preventDefault();
              window.open(getProductTargetUrl(_prod), '_blank');
          }
        : () => {};

    console.log(
        `sendDesktopTestMessage(): sending "${_testLine}" (the permission is "${Notification.permission}")${
            _prod ? ` with the product ${_prod.data_asin}` : ' without a product'
        }`
    );
    // NOTE: requireInteraction keeps the test on the screen until the user closes
    //   it, so that it can not be missed.
    desktopNotifikation(`Amazon Vine Explorer - ${AVE_VERSION}`, _message, _image, true, _onClick);
    return true;
}

/**
 * Calculates the colour that has the best contrast to the given colour.
 *
 * @param {string} hexColor The colour in the hexadecimal format
 * @returns {string} "black" or "white"
 */
function getContrastColor(hexColor) {
    // Remove the leading '#' if present
    const hex = hexColor.replace('#', '');

    // Parse RGB components
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);

    // Calculate perceived brightness according W3C Accessibility guidelines
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;

    // Return black for bright colors, white for dark colors
    return brightness > 125 ? 'black' : 'white';
}

/**
 * Calculates the background color and the text color of a button in the navigation bar.
 * In the dark mode a nearly white button would glare, because the background color of the
 * button is set inline and therefore is not replaced by the dark mode background.
 * Such a button gets the background color of the dark mode and the text color of the
 * dark mode instead. All other colors are kept, the text color is calculated from them.
 * @param {string} color The configured color of the button
 * @returns {object} An object with the properties "background" and "text"
 */
/**
 * Calculates the colours of a navigation button for the given background.
 *
 * @param {string} color The background colour of the button
 * @returns {object} The text colour and the border colour of the button
 */
function getNavButtonColors(color) {
    const _hex = colorToHex(color) || '#ffffff';

    // The hex color of a rgba value has the alpha value first (e.g. #ffrrggbb),
    // so the position of the color components has to be calculated.
    const _offset = _hex.length > 7 ? 3 : 1;
    const _r = parseInt(_hex.substr(_offset, 2), 16);
    const _g = parseInt(_hex.substr(_offset + 2, 2), 16);
    const _b = parseInt(_hex.substr(_offset + 4, 2), 16);

    // Calculate perceived brightness according W3C Accessibility guidelines
    const _brightness = (_r * 299 + _g * 587 + _b * 114) / 1000;

    if (SETTINGS.DarkMode) {
        // Only nearly white colors are replaced, so that the colored buttons
        // (e.g. yellow for the favorites) keep their color.
        if (_brightness > 240) {
            return {
                background: SETTINGS.DarkModeBackgroundColor,
                text: SETTINGS.DarkModeColor
            };
        }
    }

    return {
        background: color,
        // Return black for bright colors, white for dark colors
        text: _brightness > 125 ? 'black' : 'white'
    };
}

/**
 * Creates a button for the navigation of the Vine page.
 *
 * @param {string} mainID The id of the button
 * @param {string} text The text of the button
 * @param {string} textID The id of the text element of the button
 * @param {string} color The background colour of the button
 * @param {function} onclick The function that is called on a click
 * @param {string} [badgeId] The id of the badge of the button
 * @param {string} [badgeValue] The initial text of the badge
 * @param {string} [badgeColor] The colour of the badge
 * @returns {Element} The created button
 */
function createNavButton(mainID, text, textID, color, onclick, badgeId, badgeValue, badgeColor) {
    const _btn = document.createElement('span');
    _btn.setAttribute('id', mainID);
    _btn.setAttribute('class', 'a-button a-button-normal a-button-toggle vvp-items-button');
    _btn.addEventListener('click', onclick);

    const _btnColors = getNavButtonColors(color);

    const _btnInner = document.createElement('span');
    _btnInner.classList.add('a-button-inner');
    _btnInner.style.backgroundColor = _btnColors.background;
    _btnInner.style.display = 'flex';
    _btn.append(_btnInner);

    const _btnInnerText = document.createElement('span');
    _btnInnerText.setAttribute('id', textID);
    _btnInnerText.classList.add('a-button-text');
    _btnInnerText.innerText = text;
    // The text has to get a color that contrasts to the background of the button.
    // Otherwise the text would be white in the dark mode and therefore invisible on
    // a white button (e.g. the "all products" button).
    _btnInnerText.style.color = _btnColors.text;
    _btnInner.append(_btnInnerText);

    if (badgeId) {
        const _btnInnerBadge = document.createElement('span');
        _btnInnerBadge.setAttribute('id', badgeId);
        _btnInnerBadge.setAttribute('class', 'a-button-text');
        _btnInnerBadge.style.backgroundColor = badgeColor;
        _btnInnerBadge.style.color = getContrastColor(badgeColor);
        _btnInnerBadge.style.display = 'inline-block';
        _btnInnerBadge.style.textAlign = 'center';
        // _btnInnerBadge.style.transform = 'translate(-75%, -100%)';
        _btnInnerBadge.style.zIndex = '50';
        _btnInnerBadge.style.position = 'relativ';
        // _btnInnerBadge.style.padding = '5px';

        _btnInnerBadge.innerText = badgeValue;
        _btnInner.append(_btnInnerBadge);
    }

    return _btn;
}

/**
 * Applies the style of the product to its tile and adds the elements of AVE
 * (favorites star, dates, share button and tax info) to it.
 *
 * @param {Element} _currTile The tile of the product
 * @param {Product} _product The product of the tile
 */
function addStyleToTile(_currTile, _product) {
    // NOTE: A product that is shown on a page of a category gets the name of the
    // category for the search of the keywords. It is not stored in the database.
    addProductToKeywordSearch(_product, getPageCategoryText(document));

    if (!_product.gotFromDB) {
        // We have a new one ==> Save it to our Database ;)
        // NOTE: The promise is not awaited, so a failed write has to be caught here.
        // The write fails e.g. if a product with the same ASIN is already in the database.
        database.add(_product).catch((error) => {
            console.error(`addStyleToTile(): could not save the product ${_product.id}: ${error}`);
        });
        _currTile.style.cssText = SETTINGS.CssProductSaved;
        _currTile.classList.add('ave-element-saved');
    } else {
        let _style = SETTINGS.CssProductDefault;
        if (_product.isNew) {
            _style = SETTINGS.CssProductNewTag;
            _currTile.classList.add('ave-element-new');
        }
        if (_product.isFav) {
            _style = SETTINGS.CssProductFavTag;
            _currTile.classList.add('ave-element-fav');
        }
        _currTile.style.cssText = _style;

        // Update Timestamps
    }
    _currTile.prepend(createFavStarElement(_product));
    _currTile.prepend(createFirstSeenElement(_product));
    _currTile.prepend(createShareElement(_product));
    // insertHtmlElementAfter((_currTile.getElementsByClassName('vvp-item-product-title-container')[0]), createTaxInfoElement(_product));
    waitForHtmlElement(
        '.vvp-item-product-title-container',
        (_elem) => {
            if (!_elem) return;

            insertHtmlElementAfter(_elem, createTaxInfoElement(_product));
        },
        _currTile
    );
    waitForHtmlElement(
        '.vvp-item-badges',
        (_itemBadge) => {
            if (!_itemBadge) return;

            _itemBadge.style.marginTop = '20px';
        },
        _currTile,
        2000,
        false
    );
}

/**
 * The default delay between two products of the queue of the product details
 * in milliseconds. It is used, if the setting
 * "ProductDetailsRequestDelay" is not set.
 *
 * NOTE: Amazon blocks the account temporarily if too many requests are made
 * in a short time. The requests are therefore not made in parallel and not
 * faster than this delay.
 */
const PRODUCT_DETAILS_REQUEST_DELAY = 1500;

/**
 * The default delay between two requests for the details of the variations of
 * a product in milliseconds. It is used, if the setting
 * "VariationRequestDelay" is not set.
 *
 * NOTE: Only the requests for the variations use this delay. The pause
 * between two products of the queue is PRODUCT_DETAILS_REQUEST_DELAY.
 */
const VARIATION_REQUEST_DELAY = 500;

/**
 * Returns a delay with a random variation of +/- 50 percent.
 *
 * The randomization makes sure that the requests are not sent in a fixed
 * rhythm.
 *
 * @param {number} base The delay in milliseconds
 * @returns {number} The delay in milliseconds
 */
function getRandomizedDelay(base) {
    if (!(base > 0)) return 0;
    return Math.round(base * (0.5 + Math.random()));
}

/**
 * Returns the delay between two requests for the details of the variations.
 *
 * The delay is taken from the setting "VariationRequestDelay". It is randomized
 * by +/- 50 percent, so that the requests are not sent in a fixed rhythm.
 *
 * @returns {number} The delay in milliseconds
 */
function getVariationRequestDelay() {
    const _configured = Number(SETTINGS.VariationRequestDelay);
    const _base = Number.isFinite(_configured) && _configured >= 0 ? _configured : VARIATION_REQUEST_DELAY;
    return getRandomizedDelay(_base);
}

/**
 * Returns the pause between two products of the queue of the product details.
 *
 * The pause is taken from the setting "ProductDetailsRequestDelay". It is
 * randomized by +/- 50 percent, so that the requests are not sent in a fixed
 * rhythm.
 *
 * @returns {number} The delay in milliseconds
 */
function getProductDetailsRequestDelay() {
    const _configured = Number(SETTINGS.ProductDetailsRequestDelay);
    const _base = Number.isFinite(_configured) && _configured >= 0 ? _configured : PRODUCT_DETAILS_REQUEST_DELAY;
    return getRandomizedDelay(_base);
}

/**
 * The products whose details still have to be loaded. Every entry holds the
 * product and the resolve function of the promise that waits for it.
 * @type {object[]}
 */
const productDetailsQueue = [];

/**
 * Loads the details of all variations of a product with a parent ASIN.
 *
 * A product with a parent ASIN has no price of its own, the Vine API returns
 * the variations for it. The prices of all variations are stored in the list
 * data_estimated_tax_prices, so that the range of the prices can be shown.
 *
 * NOTE: The requests are made one after the other and not in parallel, because
 * Amazon blocks the account temporarily if too many requests are made in a short
 * time.
 *
 * @param {Product} prod The product with the variations
 * @returns {Promise<void>} Resolves when the details of the variations are loaded
 */
async function loadProductDetailsOfVariations(prod) {
    const _variations = prod.data_childs || [];
    if (_variations.length === 0) return;

    // The prices of all variations that could be loaded.
    const _prizes = [];
    // The currency of the most expensive variation.
    let _highestPrize;
    let _currency;

    for (let i = 0; i < _variations.length; i++) {
        const _child = _variations[i];
        if (!_child || !_child.asin) continue;

        // The delay is also made between the variations of a product, because
        // they are requests to the same API.
        if (i > 0) await delay(getVariationRequestDelay());

        try {
            const _childRes = await vineFetch(
                `${window.location.origin}/vine/api/recommendations/${prod.id}/item/${_child.asin}`.replace(/#/g, '%23')
            ).then((r) => r.json());
            if (_childRes.error) {
                console.error(`Could not load the details of the variation ${_child.asin}: ${_childRes.error.exceptionType}`);
                continue;
            }
            // Copy over all the returned data points of the variation, so that
            // they are not lost when the product is stored.
            for (const _dataPoint of Object.keys(_childRes.result)) {
                _child[_dataPoint] = _childRes.result[_dataPoint];
            }
            if (typeof _child.taxValue == 'number') {
                _prizes.push(_child.taxValue);
                // The currency of the product is the currency of its most
                // expensive variation.
                if (_highestPrize === undefined || _highestPrize < _child.taxValue) {
                    _highestPrize = _child.taxValue;
                    _currency = _child.taxCurrency;
                }
            }
        } catch (error) {
            console.error(`Could not load the details of the variation ${_child.asin}: ${error}`);
        }
    }

    // The list of the prices is stored with the product, so that the range of
    // the prices can be shown on the tile. If no price could be loaded, the
    // old list is kept, because it still holds the prices of the last load.
    if (_prizes.length > 0) {
        prod.data_estimated_tax_prices = _prizes;
        if (_currency) prod.data_tax_currency = _currency;
    }
}

/**
 * Loads the details of a product and stores them in the database.
 *
 * The requests are queued and made one after the other, because Amazon blocks
 * the account temporarily if too many requests are made in a short time.
 *
 * @param {Product} prod The product to load the details for
 * @returns {Promise<void>} Resolves when the details were loaded and stored
 */
async function requestProductDetailsQueued(prod) {
    return new Promise((resolve) => {
        productDetailsQueue.push({ prod: prod, resolve: resolve });
        processProductDetailsQueue();
    });
}

/**
 * Works off the queue of the product details, one product at a time.
 */
async function processProductDetailsQueue() {
    if (productDetailsQueue.length === 0) return;
    if (processProductDetailsQueue._isRunning) return;
    processProductDetailsQueue._isRunning = true;

    while (productDetailsQueue.length > 0) {
        const _entry = productDetailsQueue.shift();
        try {
            const _newProd = await requestProductDetails(_entry.prod);
            await database.update(_newProd || _entry.prod);
            updateTileStyle(_newProd || _entry.prod);
        } catch (error) {
            // NOTE: The error can be a string, an error object or null, so the
            // message is built for every case.
            const _reason = error?.message || error || 'unknown error';
            console.error(`Could not load the details of the product ${_entry.prod.id}: ${_reason}`);
        }
        _entry.resolve();
        if (productDetailsQueue.length > 0) await delay(getProductDetailsRequestDelay());
    }

    processProductDetailsQueue._isRunning = false;
}

/**
 * Checks if the details of a product were already loaded.
 *
 * NOTE: A product with a parent ASIN has no price of its own, the API returns
 * the variations for it. The details are only complete when all variations were
 * loaded.
 *
 * @param {Product} prod The product to check
 * @returns {boolean} true if the details are already in the product
 */
function hasProductDetails(prod) {
    if (!prod) return false;
    if (prod.data_asin_is_parent) {
        if (!prod.data_childs) return false;
        // A variation is loaded when it has the data of the API. The asin is
        // always there, because it comes with the list of the variations.
        return prod.data_childs.every((_child) => !_child || !_child.asin || _child.taxValue !== undefined);
    }
    // The price of a product without variations is in the list of the prices.
    return getTaxPrices(prod).length > 0;
}

/**
 * Loads the details of a product, if they are not loaded yet.
 *
 * The details are loaded, even if the setting "EnableDetailsOnFavorite" is
 * switched off. The setting decides only, if the prices of a product that is
 * marked as favorite are loaded.
 *
 * NOTE: The details are only requested after a keyword match and a product is
 * only checked against the keywords once, when it is added to the database (see
 * addProductToKeywordSearch()). So the details of a product are requested at
 * most once.
 *
 * @param {Product} prod The product to load the details for
 * @returns {Promise<void>} Resolves when the details were loaded and stored
 */
async function loadProductDetails(prod) {
    // A product that is marked as favorite and unmarked again would be loaded
    // a second time otherwise.
    if (hasProductDetails(prod)) {
        if (SETTINGS.DebugLevel > 1) console.info(`AVE: The details of ${prod.id} are already loaded.`);
        return;
    }
    console.info(`AVE: Loading the details of ${prod.id} ...`);
    await requestProductDetailsQueued(prod);
    console.info(`AVE: The details of ${prod.id} were loaded.`);
}

/**
 * Loads the details of a product, if the setting is enabled and the details
 * were not loaded yet.
 *
 * @param {Product} prod The product to load the details for
 * @returns {Promise<void>} Resolves when the details were loaded and stored
 */
async function loadProductDetailsIfEnabled(prod) {
    // NOTE: Every value that is not false means that the setting is switched on,
    // so that a broken value in the stored settings cannot switch it off silently.
    if (SETTINGS.EnableDetailsOnFavorite === false) {
        console.info(`AVE: The details of ${prod.id} were not loaded, the setting is off.`);
        return;
    }
    await loadProductDetails(prod);
}

async function requestProductDetails(prod) {
    if (prod.data_asin_is_parent) {
        /* NOTE: The recommendation id contains a # as a separator. It has to be
           encoded, otherwise everything after the first # is treated as a
           fragment of the URL and never reaches the server. */
        const res = await vineFetch(`${window.location.origin}/vine/api/recommendations/${prod.id}`.replace(/#/g, '%23')).then((r) =>
            r.json()
        );
        if (res.error) {
            if (res.error.exceptionType == 'ITEM_NOT_IN_ENROLLMENT') {
                prod.forceRemove = true;
                return prod;
            } else {
                // The exception type is not set for every error, so the message
                // of the error is used as a fallback.
                const _reason = res.error.exceptionType || res.error.message || 'unknown error';
                console.error(`requestProductDetails(): The product ${prod.id} could not be loaded: ${_reason}`);
                throw new Error(_reason);
            }
        }
        const _data = res.result;
        if (SETTINGS.DebugLevel > 1) console.log('DATA:', _data);
        prod.data_childs = _data.variations || [];

        /* A product with a parent ASIN has no price of its own, the API returns
           the variations for it. The details of every variation are loaded, so
           that the price of the product is known. The requests are made one
           after the other, because Amazon blocks the account temporarily if too
           many requests are made in a short time. */
        await loadProductDetailsOfVariations(prod);
        return prod;
    } else {
        const ret = await vineFetch(
            `${window.location.origin}/vine/api/recommendations/${prod.id}/item/${prod.data_asin}`.replace(/#/g, '%23')
        ).then((r) => r.json());
        if (SETTINGS.DebugLevel > 1) console.log('RETURN:', ret);
        if (ret.error) {
            // The exception type is not set for every error, so the message of
            // the error is used as a fallback.
            const _reason = ret.error.exceptionType || ret.error.message || 'unknown error';
            console.error(`requestProductDetails(): The product ${prod.id} could not be loaded: ${_reason}`);
            throw new Error(_reason);
        }
        const data = ret.result;
        prod.data_feature_bullets = data.featureBullets;
        prod.data_contributors = data.byLineContributors;
        prod.data_catalogSize = data.catalogSize;
        prod.data_tax_currency = data.taxCurrency;
        // The price is stored in the list of the prices, so that the prices of
        // the variations and the price of a product without variations are
        // handled the same way.
        if (Number.isFinite(data.taxValue)) prod.data_estimated_tax_prices = [data.taxValue];
        prod.data_limited_quantity = data.limitedQuantity;
        return prod;
    }
}

/**
 * Parses the tiles of the current page and starts the auto scan if it is
 * running.
 *
 * @param {boolean} hasTiles true, if the page has tiles
 */
function initTileParsing(hasTiles) {
    if (!hasTiles) {
        if (SETTINGS.DebugLevel > 10) console.log(`init(): NO TILES TO PARSE ON THIS SITE => SKIP`);
        return;
    }

    const _tiles = document.getElementsByClassName('vvp-item-tile');
    const _tilesLength = _tiles.length;
    const _tilePorms = [];
    const _parseStartTime = Date.now();
    for (let i = 0; i < _tilesLength; i++) {
        const _currTile = _tiles[i];
        _currTile.style.cssText = 'background-color: yellow;';
        _tilePorms.push(
            parseTileData(_currTile)
                .then((_product) => {
                    if (SETTINGS.DebugLevel > 14)
                        console.log('Come Back from parseTileData <<<<<<<<<< INIT <<<<<<<<<<<<<<<<<<<<<<<', _currTile, _product);
                    addStyleToTile(_currTile, _product);
                })
                .catch((error) => {
                    // The tile could not be processed. The yellow background is removed, so that
                    // the tile does not look broken. The error is rethrown to report it together
                    // with the other failed tiles.
                    _currTile.style.cssText = '';
                    throw error;
                })
        );
    }
    // NOTE: allSettled() does not throw, so the rejected tiles would be lost silently.
    Promise.allSettled(_tilePorms).then((_results) => {
        const _failed = _results.filter((_result) => _result.status === 'rejected');
        if (_failed.length > 0) {
            console.warn(`AVE => ${_failed.length} of ${_tilesLength} products on this page could not be processed`);
            if (SETTINGS.DebugLevel > 10) {
                for (const _result of _failed) {
                    console.warn(`AVE => Product failed: ${_result.reason?.message || _result.reason}`);
                }
            }
        }
        completeDelayedInit();
    });
}

/**
 * Adds the buttons for the product sites (all products, favorites, new entries)
 * to the navigation of Amazon.
 */
function initNavigationButtons() {
    const _searchbarContainer = document.getElementById('vvp-items-button-container');

    if (SETTINGS.EnableBtnAll)
        _searchbarContainer.appendChild(
            createNavButton('ave-btn-all-products', 'Alle Produkte', '', SETTINGS.BtnColorAllProducts, () => {
                createNewSite(PAGETYPE.ALL);
            })
        );
    _searchbarContainer.appendChild(
        createNavButton(
            'ave-btn-favorites',
            translate('buttons', 'favorites', 'Favoriten'),
            '',
            SETTINGS.BtnColorFavorites,
            () => {
                createNewSite(PAGETYPE.FAVORITES);
            },
            'ave-fav-items-btn-badge',
            '-',
            SETTINGS.BtnColorFavoritesBadge
        )
    );
    _searchbarContainer.appendChild(
        createNavButton(
            'ave-btn-list-new',
            translate('buttons', 'newEntries', 'Neue Einträge'),
            'ave-new-items-btn',
            SETTINGS.BtnColorNewProducts,
            () => {
                createNewSite(PAGETYPE.NEW_ITEMS);
            },
            'ave-new-items-btn-badge',
            '-',
            SETTINGS.BtnColorNewProductsBadge
        )
    );
}

/**
 * Adds the search bar for the products to the navigation of Amazon.
 */
/**
 * Searches the products of the database.
 *
 * The search text can contain the same price conditions as the keywords of the
 * notification, e.g. "kaffee price>=10". Unlike a keyword, a price can be
 * searched without a text: "price<5" shows all products that are cheaper
 * than 5.
 *
 * NOTE: A product whose price is not known can not match a price condition, so it
 * is not part of the result (matchPriceConditions() returns false for it).
 *
 * NOTE: A word with a leading minus must not occur in the description of a
 * product, e.g. "teekanne -glas" (see matchesKeyword()). The database has no
 * search for a text that must not occur, so the products that were found are
 * filtered. A search that only has words with a minus is not valid.
 *
 * @param {string} queryText The text of the search (lower case)
 * @returns {Promise<Product[]>} The products that match the search
 */
async function searchProducts(queryText) {
    const _entry = parseKeywordConfig(String(queryText ?? '').trim());
    if (!_entry.valid) {
        console.warn(`searchProducts(): the search "${queryText}" is not valid.`);
        return [];
    }

    // NOTE: The category of a product is not stored in the database, so the search
    // can not check a condition for the category.
    if (_entry.categories.length > 0) {
        console.warn(`searchProducts(): the search "${queryText}" can not check the category of a product.`);
        return [];
    }

    // NOTE: A part in double quotes is a verbatim string. The quotes are removed, so
    // that the search of the database looks for the text with its spaces (query()
    // checks every word with includes()). The words with a minus are not part of the
    // query, because the database would search for the minus as well.
    const _terms = aveSplitKeywordWords(_entry.keyword);
    // NOTE: getAll() is used when the search has no text at all, because query()
    // is meant for a text search.
    const _products = _terms.positive.length > 0 ? await database.query(_terms.positive) : await database.getAll();

    // NOTE: The words with a minus are checked on the products that were found, so
    // that the same rule applies as in the keywords (matchesKeyword()).
    const _matched =
        _terms.negative.length > 0
            ? _products.filter((prod) => matchesKeyword(String(prod.description_full ?? '').toLowerCase(), _entry.keyword))
            : _products;
    if (_entry.conditions.length === 0) return _matched;

    return _matched.filter((prod) => matchPriceConditions(_entry.conditions, getTaxPrices(prod)));
}

/**
 * Adds the search bar for the products of the database.
 */
function initSearchBar() {
    const _searchbarContainer = document.getElementById('vvp-items-button-container');

    const _searchBarSpan = document.createElement('span');
    _searchBarSpan.setAttribute('class', 'ave-search-container');
    _searchBarSpan.style.cssText = `margin-left: 0.5em;`;

    const _searchBarInput = document.createElement('input');
    _searchBarInput.setAttribute('type', 'search');
    _searchBarInput.setAttribute('placeholder', 'Suche Vine Produkte');
    _searchBarInput.setAttribute('name', 'ave-search');
    _searchBarInput.style.cssText = `width: 15em;`;
    _searchBarInput.addEventListener('keyup', (ev) => {
        const _input = _searchBarInput.value.toLowerCase();
        if (SETTINGS.DebugLevel > 10) console.log(`Updated Input: ${_input}`);
        if (_input.length >= 2) {
            if (searchInputTimeout) clearTimeout(searchInputTimeout);
            searchInputTimeout = setTimeout(
                () => {
                    searchProducts(_input).then((_objArr) => {
                        if (SETTINGS.DebugLevel > 10) console.log(`Found ${_objArr.length} Items with this Search`);
                        createNewSite(PAGETYPE.SEARCH_RESULT, _objArr);
                        searchInputTimeout = null;
                    });
                },
                ev.key === 'Enter' ? 1 : SETTINGS.SearchBarInputDelay
            );
        }
    });

    _searchBarSpan.appendChild(_searchBarInput);
    _searchbarContainer.appendChild(_searchBarSpan);
}

/**
 * Replaces the "next page" button of the pagination with a button that marks
 * the products of the current page as seen before it navigates to the next page.
 */
function initPagination() {
    const _paginationContainers = document.querySelectorAll('.a-pagination');
    _paginationContainers.forEach((_paginationContainer) => {
        if (SETTINGS.DebugLevel > 10) console.log('Manipulating Pagination');

        const _nextBtn = _paginationContainer.lastChild;
        const _isNextBtnDisabled = _nextBtn.classList.contains('a-disabled');
        // NOTE: The pagination href of Amazon is relative ("vine-items?...page=2").
        // It has to be resolved to an absolute URL, otherwise a trailing slash in
        // the current URL would produce a doubled path (see aveResolveUrl()).
        const _nextBtnLink = aveResolveUrl(_nextBtn.lastChild.getAttribute('href'));
        const _btn = _nextBtn.cloneNode(true);
        const anchorTag = _btn.querySelector('a');

        const _aveNextPageButtonText =
            'Gelesen <span class="a-letter-space"></span><span class="a-letter-space"></span><span class="larr">→</span>';

        const _AveNextArrow = document.createElement('style');
        _AveNextArrow.type = 'text/css';
        _AveNextArrow.innerHTML = `.ave-arrow::after{border-style: solid; border-width: 2px 2px 0 0; content: ''; padding: 2.5px; visibility: visible; display: inline-block; position: relative; left: -9px; top: -1px; transform: rotate(45deg);}`;

        if (!_isNextBtnDisabled) {
            _nextBtn.setAttribute('class', 'a-normal');
            _nextBtn.querySelector('span.larr').style.visibility = 'hidden';
            _nextBtn.querySelector('span.larr').classList.add('ave-arrow');
        }

        if (anchorTag) {
            anchorTag.innerHTML = _aveNextPageButtonText;
        } else {
            _btn.innerHTML = 'Gelesen';
        }

        _btn.style.color = 'unset';
        _btn.style.backgroundColor = 'lime';
        _btn.style.borderRadius = '8px';
        _btn.style.cursor = 'pointer';

        _btn.addEventListener('click', async () => {
            await markAllCurrentSiteProductsAsSeen();
            if (!_nextBtn.classList.contains('a-disabled')) {
                window.location.href = _nextBtnLink;
            }
        });

        _paginationContainer.appendChild(_btn);
        _paginationContainer.appendChild(_AveNextArrow);
    });
}

/**
 * Initialises the page of AVE.
 *
 * @param {boolean} hasTiles true, if the page shows products of Amazon
 */
function init(hasTiles) {
    // Get all Products on this page ;)

    const _aveSubpageRequest = getUrlParameter('ave-subpage');
    if (SETTINGS.DebugLevel > 10) console.log(`Got Subpage Parameter`, _aveSubpageRequest);

    if (_aveSubpageRequest) createNewSite(parseInt(_aveSubpageRequest));

    initTileParsing(hasTiles);

    initNavigationButtons();

    // The search for the keywords is also done on page load, because the products could
    // have been added by an other tab or before the page was closed.
    newProductWasAdded = true;
    processNewItems();
    updateFavoritesBtn();

    initSearchBar();

    if (hasTiles) addLeftSideButtons();

    if (SETTINGS.EnableBackgroundScan) initBackgroundScan();

    // Modify Pageination if exists
    initPagination();
}

//Sort Items by key
/**
 * Sorts an array of products by one of their properties.
 *
 * @param {Product[]} array The array to sort
 * @param {string} key The property to sort by
 * @param {string} [order] "asc" for ascending, anything else for descending
 * @returns {Product[]} The sorted array
 */
function sort_by_key(array, key, order) {
    return array.sort(function (a, b) {
        var x = a[key];
        var y = b[key];
        const multiplier = order === 'asc' ? 1 : -1;
        return (x < y ? -1 : x > y ? 1 : 0) * multiplier;
    });
}

// fix product image url
// fix for deburau/AmazonVineExplorer#30
/**
 * Removes the size information from the URL of a product image, so that the
 * browser loads the original image.
 *
 * @param {string} url The URL of the image
 * @returns {string} The corrected URL
 */
function fixProductImageUrl(url) {
    return url.replace(/\/images\/.*\/images\//, '/images/');
}
