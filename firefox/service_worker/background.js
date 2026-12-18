// VTOP Helper - Firefox compatible background script
// Cross-browser API namespace
const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

// Google OAuth2 configuration
const GOOGLE_CLIENT_ID = '208230014476-3b0u1ld7t9j08aopogkjrocbtahp1h9v.apps.googleusercontent.com';
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';
const GOOGLE_SCOPES = [
	'https://www.googleapis.com/auth/calendar',
	'https://www.googleapis.com/auth/userinfo.email',
	'https://www.googleapis.com/auth/userinfo.profile',
];

let course = '';
let faculty_slot = '';
let module_wise = true;
let file_name = {};
let data = {};
let time_last = new Date();
let det_file_name = 'table_name';
let managedDownloads = new Set();
let downloadIdToUrl = new Map();
const allowedDownloadHosts = ['vtop.vit.ac.in', 'vtopcc.vit.ac.in', 'vtop.vitbhopal.ac.in'];

chrome.runtime.onMessage.addListener((request) => {
	if (request.message === 'table_name') {
		det_file_name = 'table_name';
	}
	if (request.message === 'fac_upload_name') {
		det_file_name = 'fac_upload_name';
	}
	if (request.message === 'course-page-data') {
		data = request.data;
	}
	if (request.message === 'assignment-page-data') {
		data = request.data;
	}
});

let set_time_last = (time) => {
	time_last = time;
};
const returnMessage = (MessageToReturn) => {
	const vtopUrls = [
		'*://vtop.vit.ac.in/*',
		'*://vtopcc.vit.ac.in/vtop/*',
		'*://vtop.vitbhopal.ac.in/vtop/*',
	];
	chrome.tabs.query({ url: vtopUrls }, (tabs) => {
		let targetTab = null;
		if (tabs && tabs.length > 0) {
			targetTab = tabs[0];
		}
		const sendToTab = (tabId) => {
			const trySend = async (attempts = 3, backoff = 250) => {
				for (let i = 0; i < attempts; i++) {
					try {
						await new Promise((res) => chrome.tabs.sendMessage(tabId, { message: MessageToReturn }, (resp) => { if (chrome.runtime.lastError) res({ ok: false, err: chrome.runtime.lastError }); else res({ ok: true, resp }); }));
						return;
					} catch (e) {
					}
					await new Promise((r) => setTimeout(r, backoff * (i + 1)));
				}
				try {
					chrome.tabs.sendMessage(tabId, { message: MessageToReturn }, (resp) => {
						if (chrome.runtime.lastError) console.warn('sendMessage final attempt warning:', chrome.runtime.lastError.message);
					});
				} catch (e) {
					console.error('sendMessage final attempt exception:', e);
				}
			};
			return trySend();
		};

		if (targetTab) {
			sendToTab(targetTab.id).catch((err) => { console.warn('sendToTab error:', err); });
		} else {
			try {
				chrome.tabs.query({ active: true, currentWindow: true }, (activeTabs) => {
					if (chrome.runtime.lastError) {
						console.warn('tabs.query(active) warning:', chrome.runtime.lastError.message);
						return;
					}
					if (activeTabs && activeTabs[0]) {
						try {
							sendToTab(activeTabs[0].id).catch((err) => { console.warn('sendToTab(active) error:', err); });
						} catch (e) {
							console.warn('sendToTab(active) call failed:', e);
						}
					}
				});
			} catch (e) {
				console.warn('tabs.query(active) thrown error:', e);
			}
		}
	});
};

// --- Google OAuth2 helpers for Firefox ---

async function getRedirectURL() {
	if (browserAPI.identity && browserAPI.identity.getRedirectURL) {
		return browserAPI.identity.getRedirectURL();
	}
	// Fallback: construct Firefox redirect URI pattern
	const extId = browserAPI.runtime.id;
	return `https://${extId}.extensions.allizom.org/`;
}

async function launchOAuthFlow() {
	const redirectURL = await getRedirectURL();
	const params = new URLSearchParams({
		client_id: GOOGLE_CLIENT_ID,
		response_type: 'code',
		redirect_uri: redirectURL,
		scope: GOOGLE_SCOPES.join(' '),
		access_type: 'offline',
		prompt: 'consent',
	});
	const authUrl = `${GOOGLE_AUTH_URL}?${params.toString()}`;

	try {
		const responseUrl = await browserAPI.identity.launchWebAuthFlow({
			url: authUrl,
			interactive: true,
		});

		const url = new URL(responseUrl);
		const code = url.searchParams.get('code');
		const error = url.searchParams.get('error');

		if (error) {
			throw new Error(`OAuth error: ${error}`);
		}
		if (!code) {
			throw new Error('No authorization code received');
		}
		return { code, redirectURL };
	} catch (err) {
		console.error('launchWebAuthFlow error:', err);
		throw err;
	}
}

async function exchangeCodeForTokens(code, redirectURL) {
	const response = await fetch(GOOGLE_TOKEN_URL, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			client_id: GOOGLE_CLIENT_ID,
			code: code,
			redirect_uri: redirectURL,
			grant_type: 'authorization_code',
		}),
	});

	if (!response.ok) {
		const err = await response.text();
		throw new Error(`Token exchange failed: ${err}`);
	}

	const tokens = await response.json();
	return {
		access_token: tokens.access_token,
		refresh_token: tokens.refresh_token,
		expires_in: tokens.expires_in || 3600,
	};
}

async function refreshAccessToken(refreshToken) {
	const response = await fetch(GOOGLE_TOKEN_URL, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			client_id: GOOGLE_CLIENT_ID,
			refresh_token: refreshToken,
			grant_type: 'refresh_token',
		}),
	});

	if (!response.ok) {
		throw new Error('Token refresh failed');
	}

	const tokens = await response.json();
	return {
		access_token: tokens.access_token,
		expires_in: tokens.expires_in || 3600,
	};
}

async function getUserInfo(accessToken) {
	const response = await fetch(GOOGLE_USERINFO_URL, {
		headers: { Authorization: `Bearer ${accessToken}` },
	});

	if (!response.ok) {
		throw new Error('Failed to fetch user info');
	}

	return response.json();
}

async function getValidToken(interactive) {
	const stored = await new Promise((res) => chrome.storage.sync.get(['token_meta'], res));
	const tokenMeta = stored && stored.token_meta;

	if (tokenMeta && tokenMeta.token) {
		const now = Date.now();
		const age = now - tokenMeta.obtained_at;
		const expiry = (tokenMeta.expires_in || 3600) * 1000;

		if (age < expiry - 60000) {
			// Token still valid, verify with userinfo
			try {
				await getUserInfo(tokenMeta.token);
				return { success: true, token: tokenMeta.token };
			} catch (e) {
				// Token invalid, try refresh
			}
		}

		// Try refresh if we have a refresh token
		if (tokenMeta.refresh_token) {
			try {
				const refreshed = await refreshAccessToken(tokenMeta.refresh_token);
				const newMeta = {
					token: refreshed.access_token,
					refresh_token: tokenMeta.refresh_token,
					obtained_at: Date.now(),
					expires_in: refreshed.expires_in,
					email: tokenMeta.email,
				};
				await new Promise((res) => chrome.storage.sync.set({ token: refreshed.access_token, token_meta: newMeta }, res));
				return { success: true, token: refreshed.access_token };
			} catch (e) {
				console.warn('Token refresh failed:', e);
			}
		}
	}

	if (!interactive) {
		return { success: false, error: 'No valid token' };
	}

	// Launch interactive OAuth flow
	try {
		const { code, redirectURL } = await launchOAuthFlow();
		const tokens = await exchangeCodeForTokens(code, redirectURL);
		const userInfo = await getUserInfo(tokens.access_token);

		const newMeta = {
			token: tokens.access_token,
			refresh_token: tokens.refresh_token,
			obtained_at: Date.now(),
			expires_in: tokens.expires_in,
			email: userInfo.email,
		};

		await new Promise((res) => chrome.storage.sync.set({
			token: tokens.access_token,
			token_meta: newMeta,
		}, res));

		return { success: true, token: tokens.access_token, email: userInfo.email };
	} catch (e) {
		console.error('OAuth flow error:', e);
		return { success: false, error: e.message };
	}
}

// --- Google OAuth2 helpers end ---

self.addEventListener('unhandledrejection', (event) => {
	try {
		console.error('Unhandled promise rejection in SW:', event.reason);
	} catch (e) {
		console.error('Error logging unhandledrejection:', e);
	}
});

self.addEventListener('error', (event) => {
	try {
		console.error('Service worker error:', event.message, 'at', event.filename + ':' + event.lineno);
	} catch (e) {
		console.error('Error logging service worker error:', e);
	}
});

const trigger_download = (request) => {
	course = request.data.course;
	faculty_slot = request.data.faculty_slot;
	module_wise = request.data.module_wise;
	request.data.link_data.forEach((link) => {
		fetch(link.url, { method: 'HEAD', credentials: 'include' })
			.then((response) => {
				if (
					response.ok &&
					response.headers.get('Content-Type').includes('pdf')
				) {
					try {
						managedDownloads.add(link.url);
						try {
							chrome.downloads.download({
								url: link.url,
								conflictAction: 'uniquify',
							}, (downloadId) => {
								if (chrome.runtime.lastError) {
									console.warn('downloads.download warning:', chrome.runtime.lastError.message);
								} else if (downloadId) {
									try { downloadIdToUrl.set(downloadId, link.url); } catch (e) {}
								}
							});
						} catch (e) {
							console.error('download start error:', e);
						}
					} catch (e) {
						console.error('download start error:', e);
					}
				} else {
					console.log('Skipping non-PDF file: ', link.url);
				}
			})
			.catch((error) => {
				console.error('Error fetching file: ', error);
			});
	});
};

chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
	try {
		const ownedById = item && item.id && downloadIdToUrl.has(item.id);
		const ownedByUrl = item && item.url && managedDownloads.has(item.url);
		if (!ownedById && !ownedByUrl) return;
	} catch (e) {
		console.warn('managedDownloads check failed', e);
	}

	if (
		allowedDownloadHosts.some((host) => item.url.includes(host))
	) {
		let view;
		let fileUrlLower = item.url.toLowerCase();
		if (fileUrlLower.includes('examinations')) {
			view = 'Assignment';
		} else if (fileUrlLower.includes('coursesyllabusdownload')) {
			view = 'Syllabus';
		} else if (fileUrlLower.includes('downloadpdf')) {
			view = 'Course';
		} else {
			view = 'Unknown';
		}

		if (view == 'Course') {
			let file_extension = '';
			try {
				const fname = (item.filename || '').toString();
				const replaced = fname.replace(/([^_]*_){8}/, '');
				const parts = replaced.split('.');
				if (parts.length > 1) file_extension = '.' + parts[parts.length - 1];
			} catch (e) {
				file_extension = '';
			}

			let filenameToSuggest = '';
			try {
				if (course && faculty_slot) {
					filenameToSuggest = 'VIT Downloads/' + course + '/' + faculty_slot + '/';
					if (data && data.link_data && data.link_data[0] && data.link_data[0]['folder_title'] != undefined) {
						if (module_wise)
							filenameToSuggest += (data.link_data[0]['folder_title'] || '') + '/' + (data.link_data[0]['title'] || '') + file_extension;
						else filenameToSuggest += (data.link_data[0]['title'] || '') + file_extension;
					} else {
						filenameToSuggest += (item.filename || '').toString();
					}
				} else {
					filenameToSuggest = 'VIT Downloads/' + ((item.filename && item.filename.toString()) || new URL(item.url).pathname.split('/').pop() || 'download');
				}
			} catch (e) {
				filenameToSuggest = (item.filename && item.filename.toString()) || new URL(item.url).pathname.split('/').pop() || 'download';
			}

			if (filenameToSuggest && filenameToSuggest.trim() !== '') {
				try {
					suggest({ filename: filenameToSuggest });
				} catch (e) {
					console.warn('suggest filename failed', e);
				}
			}
			try { if (item && item.url) managedDownloads.delete(item.url); } catch (e) {}
			try { if (item && item.id) downloadIdToUrl.delete(item.id); } catch (e) {}
			course = '';
			faculty_slot = '';
		} else if (view == 'Assignment') {
			let file_extension = item.filename
				.replace(/([^_]*_){8}/, '')
				.split('.');
			file_extension = '.' + file_extension[file_extension.length - 1];
			let file_name = course;
			if (item.url.includes('doDownloadQuestion')) file_name += ' QP ';
			else if (item.url.includes('downloadSTudentDA'))
				file_name += ' Submission ';
			else {
				try {
					const fname = (item.filename && item.filename.toString()) || new URL(item.url).pathname.split('/').pop() || 'assignment';
					suggest({ filename: 'VIT Downloads/Assignments/' + fname });
				} catch (e) {
					console.warn('suggest assignment filename failed', e);
				}
				try { managedDownloads.delete(item.url); } catch (e) {}
				return;
			}
			file_name += item.filename.slice(-5, -4);
			try {
				suggest({ filename: 'VIT Downloads/Assignments/' + file_name + file_extension });
			} catch (e) {
				console.warn('suggest assignment 2 filename failed', e);
			}
			try { managedDownloads.delete(item.url); } catch (e) {}
		} else if (view == 'Syllabus') {
			let file_extension = item.filename
				.replace(/([^_]*_){8}/, '')
				.split('.');
			file_extension = '.' + file_extension[file_extension.length - 1];
			syllabus_course = item.filename.split('_')[1];
			try {
				const fname = (syllabus_course || 'syllabus') + file_extension;
				suggest({ filename: 'VIT Downloads/Syllabus/' + fname });
			} catch (e) {
				console.warn('suggest syllabus filename failed', e);
			}
			try { managedDownloads.delete(item.url); } catch (e) {}
		}
	}
});

chrome.downloads.onChanged.addListener((delta) => {
	try {
		if (!delta || !delta.id) return;
		chrome.downloads.search({ id: delta.id }, (items) => {
			if (chrome.runtime.lastError) {
				console.warn('downloads.search warning:', chrome.runtime.lastError.message);
				return;
			}
			if (!items || items.length === 0) return;
			const it = items[0];
			const url = it?.url;
			const id = it?.id;
			if (!url && !id) return;
			const ownedById = id && downloadIdToUrl.has(id);
			const ownedByUrl = url && managedDownloads.has(url);
			if (!ownedById && !ownedByUrl) return;

			const state = delta.state && delta.state.current ? delta.state.current : null;
			if (state === 'complete') {
				try { if (url) managedDownloads.delete(url); } catch (e) {}
				try { if (id) downloadIdToUrl.delete(id); } catch (e) {}
			} else if (state === 'interrupted' || state === 'cancelled') {
				try { if (url) managedDownloads.delete(url); } catch (e) {}
				try { if (id) downloadIdToUrl.delete(id); } catch (e) {}
				try {
					const host = url ? new URL(url).hostname : 'unknown host';
					chrome.notifications.create('Download Failed', {
						type: 'basic',
						iconUrl: './../assets/icons/img_128.png',
						title: 'Download Failed',
						message: `A download from ${host} failed or was interrupted.`,
					}, () => { if (chrome.runtime.lastError) console.warn('notifications.create warning:', chrome.runtime.lastError.message); });
				} catch (e) {
					console.warn('notification create failed', e);
				}
			}
		});
	} catch (e) {
		console.error('downloads.onChanged handler error:', e);
	}
});

function sleep(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

chrome.webRequest.onCompleted.addListener(
	async (details) => {
		try {
			let link = details['url'];
			time_last = new Date();
			set_time_last(time_last);
			if (link.indexOf('doStudentMarkView') !== -1) {
				try { const p = returnMessage('mark_view_page'); if (p && p.catch) p.catch((e) => console.warn('returnMessage(mark_view_page) error:', e)); } catch (e) { console.warn('returnMessage(mark_view_page) call failed:', e); }
			} else if (
				link.indexOf('processViewStudentAttendance') !== -1 ||
				link.indexOf('processBackAttendanceDetails') !== -1
			) {
				try { const p = returnMessage('view_attendance'); if (p && p.catch) p.catch((e) => console.warn('returnMessage(view_attendance) error:', e)); } catch (e) { console.warn('returnMessage(view_attendance) call failed:', e); }
			} else if (
				link.indexOf('menu.js') !== -1 ||
				link.indexOf('home') !== -1
			) {
				try {
					if (link.indexOf('menu.js') !== -1) await sleep(1500);
				} catch (e) {
					console.warn('sleep in webRequest handler failed:', e);
				}
				try { const p = returnMessage('nav_bar_change'); if (p && p.catch) p.catch((e) => console.warn('returnMessage(nav_bar_change) error:', e)); } catch (e) { console.warn('returnMessage(nav_bar_change) call failed:', e); }
			} else if (link.indexOf('processViewStudentCourseDetail') !== -1) {
				try { const p = returnMessage('course_page_change'); if (p && p.catch) p.catch((e) => console.warn('returnMessage(course_page_change) error:', e)); } catch (e) { console.warn('returnMessage(course_page_change) call failed:', e); }
			} else if (link.indexOf('vtopcc.vit.ac.in/vtop/vtopLogin') !== -1) {
				try { const p = returnMessage('vtopcc_captcha'); if (p && p.catch) p.catch((e) => console.warn('returnMessage(vtopcc_captcha) error:', e)); } catch (e) { console.warn('returnMessage(vtopcc_captcha) call failed:', e); }
			} else if (
				link.indexOf('vtop/doLogin') !== -1 ||
				link.indexOf('assets/img/favicon.png') !== -1 ||
				link.indexOf('goHomePage') !== -1
			) {
				try { const p = returnMessage('vtopcc_nav_bar'); if (p && p.catch) p.catch((e) => console.warn('returnMessage(vtopcc_nav_bar) error:', e)); } catch (e) { console.warn('returnMessage(vtopcc_nav_bar) call failed:', e); }
			} else if (link.indexOf('doSearchExamScheduleForStudent') !== -1) {
				try { const p = returnMessage('exam_schedule'); if (p && p.catch) p.catch((e) => console.warn('returnMessage(exam_schedule) error:', e)); } catch (e) { console.warn('returnMessage(exam_schedule) call failed:', e); }
			} else if (link.indexOf('processViewTimeTable') !== -1) {
				try { const p = returnMessage('time_table'); if (p && p.catch) p.catch((e) => console.warn('returnMessage(time_table) error:', e)); } catch (e) { console.warn('returnMessage(time_table) call failed:', e); }
			}
		} catch (err) {
			console.error('webRequest.onCompleted handler error:', err);
		}
	},
	{
		urls: [
			'*://vtop.vit.ac.in/*',
			'*://vtopcc.vit.ac.in/vtop/*',
			'*://vtop.vitbhopal.ac.in/vtop/*',
		],
	},
);

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
	const msg = request && request.message;
	try {
		if (msg && typeof msg === 'object' && msg.course) {
			if (msg.course !== '') trigger_download(request);
		} else if (request && request.data && request.data.link_data) {
			trigger_download(request);
		}
	} catch (err) {
		console.error('trigger_download error:', err);
	}

	if (msg === 'login') {
		(async () => {
			try {
				const result = await getValidToken(true);
				if (result.success) {
					chrome.notifications.create('Sign In', {
						type: 'basic',
						iconUrl: './../assets/icons/img_128.png',
						title: 'Sign In',
						message: `Successfully signed in with ${result.email || 'Google'}`,
					}, () => { if (chrome.runtime.lastError) console.warn('notification warning:', chrome.runtime.lastError.message); });
					sendResponse({ success: true, email: result.email });
				} else {
					const errMsg = result.error || 'Unknown error';
					if (errMsg.includes('redirect_uri_mismatch') || errMsg.includes('unauthorized_client')) {
						sendResponse({
							success: false,
							error: 'OAuth client not configured for Firefox. Add "https://' + chrome.runtime.id + '.extensions.allizom.org/" to authorized redirect URIs in Google Cloud Console.',
						});
					} else {
						sendResponse({ success: false, error: errMsg });
					}
				}
			} catch (e) {
				sendResponse({ success: false, error: e.message });
			}
		})();
		return true;
	}

	if (msg === 'logout') {
		chrome.storage.sync.set({ token: null, token_meta: null }, () => {
			if (chrome.runtime.lastError) console.warn('storage clear warning:', chrome.runtime.lastError.message);
		});
		chrome.notifications.create('Sign Out', {
			type: 'basic',
			iconUrl: './../assets/icons/img_128.png',
			title: 'Sign Out',
			message: 'Signed out from Google',
		}, () => { if (chrome.runtime.lastError) console.warn('notification warning:', chrome.runtime.lastError.message); });
		sendResponse({ success: true });
	}

	if (msg === 'get_token') {
		(async () => {
			const interactive = request && request.interactive;
			const result = await getValidToken(interactive);
			sendResponse(result);
		})();
		return true;
	}

	return false;
});

chrome.alarms.create({ periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(() => {
	let a;
	let time_nw = new Date();
});
