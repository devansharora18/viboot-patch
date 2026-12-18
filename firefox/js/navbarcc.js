let nav_barcc = () => {
	if (document.URL.match('vtopcc') != null) {
		let span = document.createElement('div');
		span.className = 'navbar-brand';
		span.style.paddingTop = '20px';
	// start with empty content; we'll append nodes programmatically
	span.innerHTML = '';
		const addLink = (text, id, target) => {
			const a = document.createElement('a');
			a.id = id;
			a.className = 'btnItem';
			a.style.color = '#fafafa';
			a.style.borderStyle = 'none';
			a.style.textDecoration = 'none';
			a.style.marginLeft = '15px';
			a.style.fontSize = '15px';
			a.href = '#';
			a.textContent = text;
			a.addEventListener('click', (e) => {
				e.preventDefault();
				try {
					if (typeof loadmydiv === 'function') loadmydiv(target);
					if (typeof toggleButtonMenuItem === 'function') toggleButtonMenuItem();
				} catch (err) {
					console.warn('navcc link click failed', err);
				}
			});
			return a;
		};

		// Clear existing content and programmatically add links to avoid inline javascript: URIs
		span.innerHTML = '';
		span.appendChild(addLink('Marks View', 'EXM0011', 'examinations/StudentMarkView'));
		span.appendChild(addLink('Class Attendance', 'ACD0042', 'academics/common/StudentAttendance'));
		span.appendChild(addLink('Course Page', 'ACD0045', 'academics/common/StudentCoursePage'));
		span.appendChild(addLink('Time Table', 'ACD0034', 'academics/common/StudentTimeTable'));
	span.appendChild(addLink('Academic Calendar', 'ACD0128', 'academics/common/CalendarPreview'));
		document
			.getElementsByClassName('navbar-header')[0]
			.insertAdjacentElement('beforeend', span);
	}
};

chrome.runtime.onMessage.addListener((request) => {
	if (request.message === 'vtopcc_nav_bar') {
		try {
			nav_barcc();
		} catch (error) {}
	}
});
