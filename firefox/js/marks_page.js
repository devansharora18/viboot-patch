// VTOP Helper — marks enhancer that never touches VTOP's watched #fixedTableContainer.
// It clones the marks container, adds totals / FAT guidance to the CLONE, inserts the
// clone above the original and hides the original with CSS only (no DOM mutation there).
(() => {
  const CONTAINER_ID = 'fixedTableContainer';
  const CLONE_ID = 'vtop-helper-marks-clone';
  const STYLE_ID = 'vtop-helper-marks-style';

  function getNum(part) {
    if (part == null) return 0;
    const n = parseFloat(String(part).replace(/[^0-9.\-]+/g, ''));
    return Number.isFinite(n) ? n : 0;
  }

  function enhanceClone(clone) {
    const tbodyList = clone.querySelectorAll('.customTable-level1 > tbody');
    if (!tbodyList.length) return false;

    let subjectHeaders = clone.querySelectorAll('.tableContent');
    if (!subjectHeaders.length) subjectHeaders = document.querySelectorAll('.tableContent');

    let other = false;
    let colspan = 8;
    let i = 0;

    for (let j = 0; j < tbodyList.length; j++) {
      const tbody = tbodyList[j];
      const sub_header_row = subjectHeaders[i] ? subjectHeaders[i].getElementsByTagName('td') : null;
      const sub_type = sub_header_row && sub_header_row[4] ? sub_header_row[4].innerHTML : '';
      i += 2;

      let tot_max_marks = 0,
        tot_weightage_percent = 0,
        tot_scored = 0,
        tot_weightage_equi = 0,
        tot_class_avg = 0;

      const table_marks = Array.from(tbody.querySelectorAll('.tableContent-level1'));
      for (let k = 0; k < table_marks.length; k++) {
        if (table_marks[k].style.background != '') {
          other = true;
          colspan = 11;
          continue;
        }
        const content = table_marks[k].innerHTML.split('<td>');
        if (content.length < 8) continue;
        tot_max_marks += getNum(content[3]);
        tot_weightage_percent += getNum(content[4]);
        tot_scored += getNum(content[6]);
        tot_weightage_equi += getNum(content[7]);
        tot_class_avg += getNum(content[8]);
      }

      // Add the totals row (only to the clone)
      if (!other) {
        tbody.insertAdjacentHTML(
          'beforeend',
          `
        <tr class="tableContent-level1" style='background: rgb(60,141,188,0.8);'>
            <td></td>
            <td><b>Total:</b></td>
            <td>${tot_max_marks.toFixed(2)}</td>
            <td>${tot_weightage_percent.toFixed(2)}</td>
            <td></td>
            <td><b>${tot_scored.toFixed(2)}</b></td>
            <td><b>${tot_weightage_equi.toFixed(2)}</b></td>
            <td><b>Lost Weightage Marks: ${(tot_weightage_percent - tot_weightage_equi).toFixed(2)}</b></td>
        </tr>
        `,
        );
      } else {
        tbody.insertAdjacentHTML(
          'beforeend',
          `
        <tr class="tableContent-level1" style='background: rgb(60,141,188,0.8);'>
            <td></td>
            <td><b>Total:</b></td>
            <td>${tot_max_marks.toFixed(2)}</td>
            <td>${tot_weightage_percent.toFixed(2)}</td>
            <td></td>
            <td><b>${tot_scored.toFixed(2)}</b></td>
            <td><b>${tot_weightage_equi.toFixed(2)}</b></td>
            <td>${tot_class_avg.toFixed(2)}</td>
            <td> </td>
            <td><b>Lost Weightage Marks:</b></td>
            <td>${(tot_weightage_percent - tot_weightage_equi).toFixed(2)}</td>
        </tr>
        `,
        );
      }

      // FAT passing marks
      let pass_marks;
      if (
        (sub_type.includes('Theory') && tot_weightage_percent == 60) ||
        (sub_type.includes('Lecture') && tot_weightage_percent == 70) ||
        (sub_type.includes('Practical') && tot_weightage_percent == 70)
      ) {
        if (tot_weightage_equi >= 34) {
          pass_marks = 40;
          tbody.insertAdjacentHTML(
            'beforeend',
            `
                <tr class="tableContent-level1" style='background: rgb(170, 255, 0,0.6);'>
                    <td colspan="${colspan}" style="text-align:center">You need only ${pass_marks} marks out of 100 in FAT to pass theory component 🥳</td>
                </tr>
                `,
          );
        } else {
          pass_marks = (34 - tot_weightage_equi) * 2.5 + 40;
          tbody.insertAdjacentHTML(
            'beforeend',
            `
                <tr class="tableContent-level1" style='background: rgb(255,0,0,0.6);'>
                    <td colspan="${colspan}" style="text-align:center"><b>Minimum marks required to clear this component is : ${pass_marks.toFixed(2)} in FAT<b></td>
                </tr>
                `,
          );
        }
      } else if ((sub_type.includes('Lab') || sub_type.includes('Online')) && tot_weightage_percent == 60) {
        if (tot_weightage_equi >= 50) {
          pass_marks = 'You have fulfilled the criteria of passing the Lab Component 🥳';
          tbody.insertAdjacentHTML(
            'beforeend',
            `
                <tr class="tableContent-level1" style='background: rgb(170, 255, 0,0.6);'>
                    <td colspan="${colspan}" style="text-align:center">${pass_marks}</td>
                </tr>
                `,
          );
        } else {
          pass_marks = 50 - tot_weightage_equi;
          tbody.insertAdjacentHTML(
            'beforeend',
            `
                <tr class="tableContent-level1" style='background: rgb(255,0,0,0.6);'>
                    <td colspan="${colspan}" style="text-align:center"><b>Minimum marks required to clear this component is : ${pass_marks.toFixed(2)} in FAT<b></td>
                </tr>
                `,
          );
        }
      } else if (sub_type.includes('Soft') && tot_weightage_percent == 60) {
        if (tot_weightage_equi >= 50) {
          pass_marks = 'You have fulfilled the criteria of passing the STS 🥳';
          tbody.insertAdjacentHTML(
            'beforeend',
            `
                <tr class="tableContent-level1" style='background: rgb(170, 255, 0,0.6);'>
                    <td colspan="${colspan}" style="text-align:center">${pass_marks}</td>
                </tr>
                `,
          );
        } else {
          pass_marks = 50 - tot_weightage_equi;
          tbody.insertAdjacentHTML(
            'beforeend',
            `
                <tr class="tableContent-level1" style='background: rgb(255,0,0,0.6);'>
                    <td colspan="${colspan}" style="text-align:center"><b>Minimum marks required to clear STS is : ${pass_marks.toFixed(2)} marks<b></td>
                </tr>
                `,
          );
        }
      }
    }
    return true;
  }

  // Only touch the container when it actually holds the Marks View tables.
  // Other VTOP pages (exam schedule, attendance, etc.) also use
  // #fixedTableContainer, so never clone/hide those.
  function isMarksTableContainer(container) {
    if (!container) return false;
    const headerRows = container.querySelectorAll('tr.tableHeader-level1, .tableHeader-level1');
    for (const row of headerRows) {
      const text = (row.textContent || '').toLowerCase();
      if (text.includes('mark title') && (text.includes('weightage') || text.includes('scored'))) return true;
    }
    const tables = container.querySelectorAll('table.customTable-level1');
    for (const table of tables) {
      const firstRow = table.querySelector('tr');
      const text = ((firstRow && firstRow.textContent) || '').toLowerCase();
      if (text.includes('mark title')) return true;
    }
    return false;
  }

  function hideOriginal(hide) {
    const existing = document.getElementById(STYLE_ID);
    if (hide) {
      if (!existing) {
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `#${CONTAINER_ID}{display:none!important;}`;
        (document.head || document.documentElement).appendChild(style);
      }
    } else if (existing) {
      existing.remove();
    }
  }

  function cleanup() {
    const old = document.getElementById(CLONE_ID);
    if (old) old.remove();
    hideOriginal(false);
  }

  let retryTimer = null;
  let retryLeft = 0;

  function rebuild() {
    clearTimeout(retryTimer);
    const container = document.getElementById(CONTAINER_ID);
    if (!container || !isMarksTableContainer(container)) {
      cleanup();
      if (retryLeft-- > 0) retryTimer = setTimeout(rebuild, 150);
      return;
    }

    const hasContent = container.children.length > 0 || container.textContent.trim().length > 0;
    if (!hasContent) {
      cleanup();
      if (retryLeft-- > 0) retryTimer = setTimeout(rebuild, 150);
      return;
    }

    const previous = document.getElementById(CLONE_ID);
    if (previous) previous.remove();

    // Read-only clone of VTOP's container. The original is never modified.
    const clone = container.cloneNode(true);
    clone.id = CLONE_ID;
    enhanceClone(clone);

    container.parentNode.insertBefore(clone, container);
    hideOriginal(true);
  }

  function scheduleRebuild(tries) {
    retryLeft = tries == null ? 30 : tries;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(rebuild, 150);
  }

  function isOurNode(node) {
    if (!node || node.nodeType !== 1) return false;
    if (node.id === CLONE_ID || node.id === STYLE_ID) return true;
    return !!(node.closest && node.closest('#' + CLONE_ID));
  }

  // Watch VTOP's own updates (AJAX semester reload, content load) without watching our clone.
  const observer = new MutationObserver((records) => {
    for (const rec of records) {
      const target = rec.target.nodeType === 1 ? rec.target : rec.target.parentElement;
      if (!target) continue;
      if (target.closest && target.closest('#' + CLONE_ID)) continue;
      if (target.id === STYLE_ID || (target.closest && target.closest('#' + STYLE_ID))) continue;

      let relevant = false;
      if (target.closest && target.closest('#' + CONTAINER_ID)) {
        relevant = true;
      } else {
        let hasForeignNode = false;
        for (const node of [...rec.addedNodes, ...rec.removedNodes]) {
          if (!node || node.nodeType !== 1) continue;
          if (isOurNode(node) || node.id === STYLE_ID) continue;
          hasForeignNode = true;
          if (
            node.id === CONTAINER_ID ||
            (node.querySelector && node.querySelector('#' + CONTAINER_ID)) ||
            (node.matches && node.matches('.customTable-level1, .tableHeader-level1, .tableContent-level1'))
          ) {
            relevant = true;
            break;
          }
        }
        // Wholesale content replacement when leaving/entering a page
        if (
          !relevant &&
          hasForeignNode &&
          rec.removedNodes.length > 0 &&
          target.closest &&
          target.closest('#page-wrapper, #b5-pagewrapper')
        ) {
          relevant = true;
        }
      }
      if (relevant) {
        scheduleRebuild(8);
        return;
      }
    }
  });

  if (document.documentElement) {
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
  scheduleRebuild(2);

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((request) => {
      if (request && request.message === 'mark_view_page') {
        scheduleRebuild(60);
      }
    });
  }
})();
