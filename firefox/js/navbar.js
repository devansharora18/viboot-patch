const nav_bar_change = () => {
	let items_list = Array.from(document.getElementsByTagName('a')).filter(
		(e) => e.dataset.url,
	);
	let marks, attendance, time_table, calendar, course_page;
	for (let i = 0; i < items_list.length; i++) {
		let item = items_list[i].innerText.trim();
		if (item.includes('Class Attendance')) {
			attendance = i;
		} else if (item.includes('Time Table')) {
			time_table = i;
		} else if (item.includes('Calendar')) {
			calendar = i;
		} else if (item.includes('Marks')) {
			marks = i;
		} else if (item.includes('Course Page')) {
			course_page = i;
		}
	}
	let nav = document.getElementsByClassName('collapse navbar-collapse');
	const makeNavButton = (label, targetIndex) => {
		const btn = document.createElement('button');
		btn.className = 'btn btn-primary border-primary shadow-none';
		btn.type = 'button';
		btn.style.cssText = 'background: rgba(13,110,253,0);border-style: none;';
	btn.classList.add('vtop-helper-nav-short');
		btn.textContent = label;
		btn.addEventListener('click', () => {
			try {
				const links = Array.from(document.getElementsByTagName('a')).filter((e) => e.dataset.url);
				const link = links[targetIndex];
				if (!link) return;
				// Safe navigation: prefer site-provided function if present
				try {
					const dataUrl = link.dataset && link.dataset.url;
					if (dataUrl && typeof loadmydiv === 'function') {
						loadmydiv(dataUrl);
						if (typeof toggleButtonMenuItem === 'function') toggleButtonMenuItem();
						return;
					}
				} catch (e) {
					// ignore and try other fallbacks
				}
				// If href is a normal URL (not javascript:), use location assign
				try {
					const href = link.getAttribute('href') || link.href || '';
					if (href && !href.trim().toLowerCase().startsWith('javascript:')) {
						window.location.href = href;
						return;
					}
				} catch (e) {}
				// Last resort: attempt a guarded click (may still be blocked by CSP)
				try {
					link.click();
				} catch (e) {
					console.warn('nav button safe click failed', e);
				}
			} catch (e) {
				console.warn('nav button click failed', e);
			}
		});
		return btn;
	};

	let span = document.createElement('div');
	span.id = 'navbar';
	const textSpan = document.createElement('span');
	textSpan.className = 'navbar-text px-0 px-sm-2 mx-0 mx-sm-1 text-light';
	span.appendChild(textSpan);

	// Append core buttons if indices are found
	if (typeof attendance === 'number') span.appendChild(makeNavButton('Attendance', attendance));
	if (typeof marks === 'number') span.appendChild(makeNavButton('Marks', marks));
	if (typeof calendar === 'number') span.appendChild(makeNavButton('Calendar', calendar));
	if (typeof course_page === 'number') span.appendChild(makeNavButton('Course Page', course_page));
	if (typeof time_table === 'number') span.appendChild(makeNavButton('Time Table', time_table));

	if (nav && nav[0]) {
		try {
			nav[0].insertBefore(span, nav[0].children[0]);
		} catch (e) {
			console.warn('insertBefore failed', e);
		}
	}

	// Use a stable NodeList and a unique class to wire click-disable behavior
	const navButtons = span.querySelectorAll('.vtop-helper-nav-short');
	navButtons.forEach((button) => {
		button.addEventListener('click', () => {
			navButtons.forEach((but) => (but.disabled = true));
			setTimeout(() => navButtons.forEach((but) => (but.disabled = false)), 1500);
		});
	});
};

const clear_navbar = () => {
	const el = document.getElementById('navbar');
	if (el) el.remove();
};

function sleep(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}
let flag = false;

chrome.runtime.onMessage.addListener((request) => {
	if (request.message === 'nav_bar_change') {
		try {
			if (
				document.getElementsByClassName('btn-group dropend')[0].style
					.backgroundColor === 'red'
			) {
				document
					.getElementsByClassName('btn-group dropend')[0]
					.remove();
			}
			if (
				document.getElementsByClassName(
					'btn btn-primary border-primary shadow-none',
				).length == 0 &&
				flag
			) {
				nav_bar_change();
			}
		} catch (error) {
			// console.log(error);
		}
	}
});
if (
	document.getElementsByClassName('btn-group dropend')[0]?.style
		.backgroundColor === 'red'
) {
	document.getElementsByClassName('btn-group dropend')[0].remove();
}
if (
	document.getElementsByClassName(
		'btn btn-primary border-primary shadow-none',
	).length == 0
) {
	window.addEventListener('load', nav_bar_change, false);
	flag = true;
}

let input = document.createElement('input');
