// Clean and single implementation

// Parse timetable
const get_time_table_details_clean = () => {
	const details = { courseCode: [], courseTitle: [], slot: [], venue: [], facName: [], facSchool: [], allSlots: [] };
	const tbody = document.getElementsByTagName('tbody')[0];
	if (!tbody) return details;
	const rows = Array.from(tbody.children || []);
	for (let i = 2; i < rows.length - 2; i++) {
		const td = rows[i].children;
		const raw = (td[2] && td[2].innerText) || '';
		const code_title = raw.split('\n')[0].trim();
		const [code = '', title = ''] = code_title.split('-').map(s => (s ? s.trim() : ''));
		const slotVenueRaw = (td[7] && td[7].innerText) || '';
		const slot_venue = slotVenueRaw.replace(/(\r\n|\n|\r)/gm, '').split('-');
		const slot = (slot_venue[0] && slot_venue[0].trim()) || 'NIL';
		const venue = (slot_venue[1] && slot_venue[1].trim()) || 'NIL';
		const facRaw = (td[8] && td[8].innerText) || '';
		const facParts = facRaw.replace(/(\r\n|\n|\r)/gm, '').split('-');
		const fac_name = (facParts[0] && facParts[0].trim()) || 'NIL';
		const fac_school = (facParts[1] && facParts[1].trim()) || 'NIL';
		details.courseCode.push(code);
		details.courseTitle.push(title);
		details.slot.push(slot);
		details.venue.push(venue);
		details.facName.push(fac_name);
		details.facSchool.push(fac_school);
		details.allSlots = details.allSlots.concat(slot.split('+'));
	}
	return details;
};

// Expose cleaned functions under original names used elsewhere
const get_time_table_details = get_time_table_details_clean;

const add_buttons_clean = () => {
	if (document.getElementById('vtop-helper-sync-wrapper')) return;
	const wrapper = document.createElement('div');
	wrapper.id = 'vtop-helper-sync-wrapper';
	wrapper.style.textAlign = 'center';
	wrapper.style.margin = '8px 0';
	const label = document.createElement('label');
	label.innerText = '*Choose Date for syncing time table :';
	label.style.color = 'red';
	label.style.display = 'block';
	wrapper.appendChild(label);
	const date_holder = document.createElement('input');
	date_holder.type = 'date';
	date_holder.id = 'min_date';
	date_holder.style.margin = '8px';
	const now = new Date();
	date_holder.min = now.toISOString().split('T')[0];
	date_holder.max = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 180).toISOString().split('T')[0];
	wrapper.appendChild(date_holder);
	const btn = document.createElement('button');
	btn.type = 'button';
	btn.id = 'sync_dates_btn';
	btn.textContent = 'Sync assignments with Google Calendar';
	btn.style.cssText = 'padding:6px 10px;border-radius:18px;border:1px solid rgba(0,0,0,0.12);background:#fff;cursor:pointer;';
	wrapper.appendChild(btn);
	const target = document.getElementsByClassName('table-responsive')[0] || document.body;
	target.insertAdjacentElement('beforebegin', wrapper);
};
const add_buttons = add_buttons_clean;

// Keep the rest of the cleaned implementation (times, days, helpers, calendar_tt, sync_calender_tt)
// Expanded times mapping (L-slots). These are conservative/typical times; adjust per campus if needed.
const times = {
	L1: ['T08:00:00.000+05:30'],
	L2: ['T08:50:00.000+05:30'],
	L3: ['T09:51:00.000+05:30'],
	L4: ['T10:40:00.000+05:30'],
	L5: ['T11:40:00.000+05:30'],
	L6: ['T12:30:00.000+05:30'],
	L7: ['T13:30:00.000+05:30'],
	L8: ['T14:20:00.000+05:30'],
	L9: ['T15:20:00.000+05:30'],
	L10: ['T16:10:00.000+05:30'],
	L11: ['T17:10:00.000+05:30'],
	L12: ['T18:00:00.000+05:30'],
	// evening / alternate slots
	L13: ['T08:00:00.000+05:30'],
	L14: ['T09:00:00.000+05:30'],
	L15: ['T10:00:00.000+05:30'],
	L16: ['T11:00:00.000+05:30'],
	L17: ['T12:00:00.000+05:30'],
	L18: ['T13:00:00.000+05:30'],
	L19: ['T14:00:00.000+05:30'],
	L20: ['T15:00:00.000+05:30'],
	L21: ['T16:00:00.000+05:30'],
	L22: ['T17:00:00.000+05:30'],
	L23: ['T18:00:00.000+05:30'],
	// extended numeric slots often used (31..35)
	L31: ['T14:00:00.000+05:30'],
	L33: ['T15:51:00.000+05:30'],
	L35: ['T17:40:00.000+05:30']
};

// Mapping slots to weekday buckets (d1..d5). Adjust if your site uses different conventions.
const days = {
	L1: ['d1'], L2: ['d1'], L3: ['d1'], L4: ['d1'], L5: ['d1'], L6: ['d1'],
	L7: ['d2'], L8: ['d2'], L9: ['d2'], L10: ['d2'], L11: ['d2'], L12: ['d2'],
	L13: ['d3'], L14: ['d3'], L15: ['d3'], L16: ['d3'], L17: ['d3'], L18: ['d3'],
	L19: ['d4'], L20: ['d4'], L21: ['d4'], L22: ['d4'], L23: ['d4'],
	L25: ['d5'], L26: ['d5'], L27: ['d5'], L28: ['d5'], L29: ['d5'],
	L31: ['d1'], L33: ['d1'], L35: ['d1']
};
const get_dates = (end) => { const start_date = new Date(); const end_date = new Date(end); const dates = { d1: [], d2: [], d3: [], d4: [], d5: [] }; let date = new Date(start_date.getTime()); let count = 0; while (date <= end_date && count < 7) { const dow = date.getDay(); if (dow === 1) dates.d1.push(new Date(date)); if (dow === 2) dates.d2.push(new Date(date)); if (dow === 3) dates.d3.push(new Date(date)); if (dow === 4) dates.d4.push(new Date(date)); if (dow === 5) dates.d5.push(new Date(date)); date.setDate(date.getDate() + 1); count++; } return dates; };
const add_time = (start, add) => { const date = new Date(`2023${start}`); const new_date = new Date(date.getTime() + add * 60000); const hh = String(new_date.getHours()).padStart(2, '0'); const mm = String(new_date.getMinutes()).padStart(2, '0'); return `T${hh}:${mm}:00.000+05:30`; };
// Guard the sleep helper to avoid "Identifier 'sleep' has already been declared" when
// the script is injected multiple times or another script defines `sleep`.
if (typeof sleep === 'undefined') {
	var sleep = function(ms) { return new Promise(function(resolve) { setTimeout(resolve, ms); }); };
}
let error_code1 = 0;
const fetchWithRetry = async (url, opts = {}, retries = 2, backoff = 300) => { try { const res = await fetch(url, opts); if (!res.ok && retries > 0 && (res.status >= 500 || res.status === 429)) { await sleep(backoff); return fetchWithRetry(url, opts, retries - 1, backoff * 2); } return res; } catch (err) { if (retries > 0) { await sleep(backoff); return fetchWithRetry(url, opts, retries - 1, backoff * 2); } throw err; } };
const calendar_tt = async (title, code, venue, date, facName, slot, time, token, day_count) => { try { const end_time = slot && slot.charAt && slot.charAt(0) === 'L' ? add_time(time, 100) : add_time(time, 50); const summary = `${title}-${venue}`; const startIso = date + time; try { const searchUrl = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(startIso)}&timeMax=${encodeURIComponent(startIso)}&q=${encodeURIComponent(summary)}&singleEvents=true`; const searchRes = await fetchWithRetry(searchUrl, { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } }, 1); if (searchRes && searchRes.ok) { const searchData = await searchRes.json(); if (searchData && searchData.items && searchData.items.length > 0) return true; } } catch (e) { console.warn('vtophelper: calendar search failed', e); } const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all&sendNotifications=true&alt=json`; const body = JSON.stringify({ end: { dateTime: date + end_time, timeZone: 'Asia/Kolkata' }, start: { dateTime: date + time, timeZone: 'Asia/Kolkata' }, recurrence: ['RRULE:FREQ=WEEKLY;COUNT=' + day_count], eventType: 'default', description: `${code}-${facName}`, summary, }); try { const res = await fetchWithRetry(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token, Accept: 'application/json', 'Content-Type': 'application/json' }, body }, 2, 300); const data = res ? await res.json() : null; if (data && data.error) { if (data.error.code === 401) { error_code1 = 401; return false; } else if (data.error.code === 403) { await sleep(500); return calendar_tt(title, code, venue, date, facName, slot, time, token, day_count); } } return true; } catch (err) { console.warn('vtophelper: calendar create failed', err); return false; } } catch (err) { console.error('vtophelper: calendar_tt top-level error', err); return false; } };
const sync_calender_tt = () => {
	const details = get_time_table_details();
	try {
		// Ensure UI exists
		add_buttons();
		const sync_btn = document.getElementById('sync_dates_btn');
		if (!sync_btn) return;

		// Helper: ask SW for a valid token
		// Helper: ask SW for a valid token with content-script retry wrapper
		const sendMessageWithRetry = (msg, retries = 3, backoff = 300) => new Promise((resolve) => {
			const attempt = (n) => {
				try {
					chrome.runtime.sendMessage(msg, (resp) => {
						if (chrome.runtime.lastError) {
							if (n > 0) return setTimeout(() => attempt(n - 1), backoff * (4 - n));
							return resolve({ success: false, error: chrome.runtime.lastError.message });
						}
						return resolve(resp || { success: false, error: 'no response' });
					});
				} catch (e) {
					if (n > 0) return setTimeout(() => attempt(n - 1), backoff * (4 - n));
					return resolve({ success: false, error: e && e.message });
				}
			};
			attempt(retries);
		});

		const obtainToken = () => sendMessageWithRetry({ message: 'get_token' }, 3, 300);

		sync_btn.addEventListener('click', async () => {
			const till_date = document.getElementById('min_date').value;
			if (!till_date) {
				const date = new Date();
				const min_date = date.toISOString().split('T')[0];
				const max_date = new Date(date.getTime() + 1000 * 60 * 60 * 24 * 180).toISOString().split('T')[0];
				alert(`Please Enter the date in range of ${min_date} - ${max_date}!!!`);
				return;
			}
			sync_btn.disabled = true;
			const sync_wait = document.createElement('div');
			const stmt = document.createElement('h4');
			stmt.innerText = `Please Wait while the dates get synced!!!`;
			stmt.style.textAlign = 'center';
			stmt.style.color = 'red';
			sync_wait.appendChild(stmt);
			sync_wait.id = 'sync_wait_txt';
			sync_btn.insertAdjacentElement('afterend', sync_wait);

			const tokenResp = await obtainToken();
			if (!tokenResp || !tokenResp.success || !tokenResp.token) {
				alert('Failed to obtain Google token. Please sign in using the extension popup.');
				sync_btn.disabled = false;
				if (document.getElementById('sync_wait_txt')) document.getElementById('sync_wait_txt').hidden = true;
				return;
			}
			const token = tokenResp.token;

			// Safe fallback helpers
			const wdc = (start, end) => {
				try {
					if (typeof workingDayCount === 'function') return workingDayCount(start, end);
				} catch (e) {}
				const ms = Math.abs(end - start);
				return Math.ceil(ms / (1000 * 60 * 60 * 24));
			};
			const fmt = (darr) => {
				try {
					if (typeof format_date === 'function') return format_date(darr);
				} catch (e) {}
				if (!Array.isArray(darr) || darr.length === 0) return '';
				const dt = darr[0];
				return new Date(dt).toISOString().split('T')[0];
			};

			const day_count = Math.ceil(wdc(new Date(), new Date(till_date)) / 5);
			const dates = get_dates(till_date);

			for (let i = 0; i < details.slot.length; i++) {
				const individual_slot = (details.slot[i] || '').split('+');
				const courseCode = details.courseCode[i];
				const courseTitle = details.courseTitle[i];
				const facName = details.facName[i];
				const venue = details.venue[i];
				if (!venue || venue === 'NIL') continue;
				for (let j = 0; j < individual_slot.length; j++) {
					const weekDay = days[individual_slot[j]] || [];
					if (parseInt((individual_slot[j] || '').slice(1)) % 2 === 0 && (individual_slot[j] || '').charAt(0) === 'L') continue;
					for (let k = 0; k < weekDay.length; k++) {
						let d = dates[weekDay[k]];
						d = fmt(d);
						const time = (times[individual_slot[j]] && times[individual_slot[j]][k]) || times[individual_slot[j]]?.[0] || 'T08:00:00.000+05:30';
						if (d && d.indexOf('NaN') !== 0) {
							const ok = await calendar_tt(courseTitle, courseCode, venue, d, facName, individual_slot[j], time, token, day_count);
								if (!ok && error_code1 === 401) {
									alert('Please re-login with your Google account and refresh the page.');
									try { sendMessageWithRetry({ message: 'logout' }); } catch (e) {}
									break;
								}
						}
						await sleep(500);
					}
				}
				if (i === details.slot.length - 1 && error_code1 !== 401) {
					const syncWaitEl = document.getElementById('sync_wait_txt');
					if (syncWaitEl) syncWaitEl.hidden = true;
					alert(`Time Table is successfully synced to calendar till ${till_date} \ud83e\udd73`);
					sync_btn.disabled = false;
				}
			}
		});

		// Informational UI when not signed in is still useful
		let existingUl = null;
		const allUls = document.querySelectorAll('ul');
		for (let ul of allUls) {
			const computedStyle = window.getComputedStyle(ul);
			const parentDiv = ul.closest('.form-group') || ul.closest('div');
			if (computedStyle.fontSize === '12px' || (parentDiv && parentDiv.innerHTML.includes('Note:')) || ul.style.fontSize === '12px') {
				existingUl = ul;
				break;
			}
		}
		if (existingUl) {
			const li = document.createElement('li');
			li.style.cssText = 'text-align: justify; font-size: 12px;';
			li.innerHTML = '[VTOP Helper] Sign in with Google in the extension popup to sync your timetable with Google Calendar.';
			existingUl.appendChild(li);
		} else {
			const div = document.createElement('div');
			div.style.cssText = 'background-color: #fff3cd; border: 1px solid #ffeaa7; border-radius: 8px; padding: 12px 16px; margin: 15px 0; text-align: center;';
			const stmt = document.createElement('p');
			stmt.innerText = '[VTOP Helper] Sign in with Google in the extension popup to sync your timetable with Google Calendar.';
			stmt.style.cssText = 'color: #856404; margin: 0; font-size: 14px; font-weight: 500;';
			div.appendChild(stmt);
			const table = document.getElementsByClassName('table-responsive')[0];
			if (table) table.insertAdjacentElement('beforebegin', div);
		}
	} catch (err) {}
};

chrome.runtime.onMessage.addListener((request) => {
	if (request.message === 'time_table') {
		try {
			sync_calender_tt();
		} catch (error) {
			// noop
		}
	}
});
