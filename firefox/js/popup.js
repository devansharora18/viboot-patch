document.addEventListener('DOMContentLoaded', function () {
	const loginBtn = document.getElementById('login-btn');
	const logoutBtn = document.getElementById('logout-btn');
	const userInfo = document.getElementById('user-info');

	// Display extension version from manifest
	const versionElement = document.getElementById('extension-version');
	if (versionElement) {
		const manifestData = chrome.runtime.getManifest();
		versionElement.textContent = manifestData.version;
	}

	// Check authentication status - use token_meta for Firefox
	chrome.storage.sync.get(['token_meta', 'token'], (result) => {
		const tokenMeta = result && result.token_meta;
		const token = result && result.token;
		const isLoggedIn = !!(tokenMeta && tokenMeta.token) || !!token;
		if (isLoggedIn) {
			const email = tokenMeta && tokenMeta.email;
			showLoggedInState(email);
		} else {
			showLoggedOutState();
		}
	});

	// Lightweight sendMessage with retry/backoff for transient SW unavailability
	const sendMessageWithRetry = (msg, cb, retries = 3, backoff = 250) => {
		const attempt = (n) => {
			try {
				chrome.runtime.sendMessage(msg, (resp) => {
					if (chrome.runtime.lastError) {
						if (n > 0) {
							setTimeout(() => attempt(n - 1), backoff * (4 - n));
						} else {
							console.warn('sendMessageWithRetry final error:', chrome.runtime.lastError.message);
							if (typeof cb === 'function') cb(null);
						}
					} else {
						if (typeof cb === 'function') cb(resp);
					}
				});
			} catch (e) {
				if (n > 0) setTimeout(() => attempt(n - 1), backoff * (4 - n));
				else { console.warn('sendMessageWithRetry thrown:', e); if (typeof cb === 'function') cb(null); }
			}
		};
		attempt(retries);
	};

	// Login functionality
	if (loginBtn) {
		loginBtn.addEventListener('click', () => {
			loginBtn.disabled = true;
			loginBtn.textContent = 'Signing in...';
			sendMessageWithRetry({ message: 'login' }, (response) => {
				loginBtn.disabled = false;
				loginBtn.textContent = 'Sign in with Google';
				if (response && response.success) {
					showLoggedInState(response.email);
				} else if (response && response.error) {
					if (userInfo) userInfo.textContent = 'Error: ' + response.error;
				}
			});
		});
	}

	// Logout functionality
	if (logoutBtn) {
		logoutBtn.addEventListener('click', () => {
			sendMessageWithRetry({ message: 'logout' });
			showLoggedOutState();
		});
	}

	function showLoggedInState(email) {
		if (loginBtn) loginBtn.style.display = 'none';
		if (logoutBtn) logoutBtn.style.display = 'block';
		if (userInfo) userInfo.textContent = email ? 'Signed in as ' + email : 'Signed in with Google';
	}

	function showLoggedOutState() {
		if (loginBtn) loginBtn.style.display = 'block';
		if (logoutBtn) logoutBtn.style.display = 'none';
		if (userInfo) userInfo.textContent = 'Sign in to sync with Google Calendar';
	}
});
