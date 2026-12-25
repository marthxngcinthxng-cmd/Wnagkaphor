const app = document.getElementById('app');
const modalBackdrop = document.getElementById('modalBackdrop');
const modal = document.getElementById('modal');
let currentUser = null;
let settings = {};
let dashboardSection = 'overview';

async function api(url, options = {}) {
  const headers = options.headers || {};
  if (options.body && typeof options.body !== 'string') {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  const res = await fetch(url, { ...options, headers });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2600);
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' }[c]));
}

function openModal(html) {
  modal.innerHTML = html;
  modalBackdrop.hidden = false;
  modal.querySelector('.close-btn')?.addEventListener('click', closeModal);
}

function closeModal() { modalBackdrop.hidden = true; modal.innerHTML = ''; }
modalBackdrop.addEventListener('click', e => { if (e.target === modalBackdrop) closeModal(); });

async function loadSession() {
  try {
    const data = await api('/api/auth/me');
    currentUser = data.user;
  } catch { currentUser = null; }
  document.getElementById('authButton').textContent = currentUser ? currentUser.name : 'Sign in';
  document.getElementById('dashboardLink').style.display = currentUser ? '' : 'none';
}

async function loadSettings() {
  settings = await api('/api/settings');
  document.getElementById('schoolName').textContent = settings.school_name || 'Wangkaphor School';
  document.getElementById('schoolTagline').textContent = settings.school_tagline || 'Knowledge, Integrity, Excellence';
  document.title = settings.school_name || 'Wangkaphor School';
}

function dateLabel(date) {
  if (!date) return { day: '--', month: 'TBD' };
  const d = new Date(date + 'T12:00:00');
  return { day: d.getDate(), month: d.toLocaleString('en', { month: 'short' }).toUpperCase() };
}

function longDate(date) {
  if (!date) return 'Date to be announced';
  return new Date(date + 'T12:00:00').toLocaleDateString('en', { year:'numeric', month:'long', day:'numeric' });
}

async function homePage() {
  const [activities, announcements] = await Promise.all([api('/api/activities'), api('/api/announcements')]);
  app.innerHTML = `
    <section class="hero">
      <div class="hero-content">
        <div class="hero-kicker">Wangkaphor School</div>
        <h1>${escapeHtml(settings.hero_title || 'Learn with purpose. Lead with character.')}</h1>
        <p>${escapeHtml(settings.hero_text || 'A caring learning community where every student discovers their strengths and prepares for the future.')}</p>
        <div class="hero-actions">
          <a href="#/activities" class="primary-btn" style="text-decoration:none">Explore school life</a>
          <a href="#/competitions" class="secondary-btn" style="text-decoration:none">Join a competition</a>
        </div>
      </div>
    </section>
    <section class="stats-strip"><div class="stats-strip-inner">
      <div class="stat"><strong>1,280+</strong><span>Active students</span></div>
      <div class="stat"><strong>86</strong><span>Dedicated teachers</span></div>
      <div class="stat"><strong>32</strong><span>Clubs & activities</span></div>
      <div class="stat"><strong>48</strong><span>Years of excellence</span></div>
    </div></section>
    <section class="section">
      <div class="section-heading"><div><h2>Life at Wangkaphor</h2><p>Learning beyond the classroom</p></div><a class="text-link" href="#/activities">View all activities →</a></div>
      <div class="cards-grid">${activities.slice(0,3).map(a => activityCard(a)).join('')}</div>
    </section>
    <section class="split-section">
      <div><div class="section-heading"><div><h2>Latest announcements</h2><p>Important news for our community</p></div></div>
      <div class="announcement-list">${announcements.slice(0,4).map(a => announcementRow(a)).join('')}</div></div>
      <div><div class="section-heading"><div><h2>Our mission</h2><p>What guides every day</p></div></div>
      <div class="card" style="padding:28px"><span class="eyebrow">Education with purpose</span><h3 style="font-size:24px">Grow knowledge. Build character. Serve community.</h3><p>We provide inclusive, future-ready learning that balances academic excellence with wellbeing, creativity, and civic responsibility.</p><a class="text-link" href="#/activities">Discover our programs →</a></div></div>
    </section>`;
  track('page_view', '/');
}

function activityCard(a) {
  const category = (a.category || 'academic').toLowerName ? (a.category || 'academic').toLowerName() : String(a.category || 'academic').toLowerCase();
  return `<article class="card"><div class="card-cover ${category.includes('sport')?'sports':category.includes('art')?'arts':'academic'}">${a.image ? `<img src="${escapeHtml(a.image)}" alt="">` : ''}</div><div class="card-body"><span class="eyebrow">${escapeHtml(a.category)}</span><h3>${escapeHtml(a.title)}</h3><p>${escapeHtml(a.description || '')}</p><div class="meta"><span>📅 ${longDate(a.date)}</span><span>📍 ${escapeHtml(a.location || 'School campus')}</span></div></div></article>`;
}

function announcementRow(a) {
  const d = dateLabel(a.created_at?.slice(0,10));
  return `<article class="announcement-row"><div class="date-box"><strong>${d.day}</strong><span>${d.month}</span></div><div><h3>${escapeHtml(a.title)}</h3><p>${escapeHtml(a.body)}</p></div>${a.pinned ? '<span class="pill">Pinned</span>' : ''}</article>`;
}

async function activitiesPage() {
  const activities = await api('/api/activities');
  app.innerHTML = `<section class="page-hero"><div class="page-title"><h1>School activities</h1><p>Events, clubs, and opportunities across our learning community</p></div></section>
    <section class="page-content"><div class="toolbar"><input id="activitySearch" placeholder="Search activities"><select id="activityFilter"><option value="">All categories</option><option>Academic</option><option>Sports</option><option>Arts</option><option>Community</option></select></div><div class="cards-grid" id="activityGrid">${activities.map(activityCard).join('')}</div></section>`;
  const render = () => {
    const q = document.getElementById('activitySearch').value.toLowerCase();
    const category = document.getElementById('activityFilter').value;
    document.getElementById('activityGrid').innerHTML = activities.filter(a => (!category || a.category === category) && (`${a.title} ${a.description}`.toLowerCase().includes(q))).map(activityCard).join('') || '<div class="empty">No activities match your search.</div>';
  };
  document.getElementById('activitySearch').oninput = render;
  document.getElementById('activityFilter').onchange = render;
  track('page_view', '/activities');
}

async function announcementsPage() {
  const announcements = await api('/api/announcements');
  app.innerHTML = `<section class="page-hero"><div class="page-title"><h1>Announcements</h1><p>Stay informed with the latest school updates</p></div></section><section class="page-content"><div class="toolbar"><input id="announcementSearch" placeholder="Search announcements"><select id="announcementFilter"><option value="">All categories</option><option>General</option><option>Academic</option><option>Sports</option><option>Student Life</option></select></div><div class="announcement-list" id="announcementGrid">${announcements.map(a => announcementRow(a)).join('')}</div></section>`;
  const render = () => {
    const q = document.getElementById('announcementSearch').value.toLowerCase();
    const category = document.getElementById('announcementFilter').value;
    document.getElementById('announcementGrid').innerHTML = announcements.filter(a => (!category || a.category === category) && (`${a.title} ${a.body}`.toLowerCase().includes(q))).map(announcementRow).join('') || '<div class="empty">No announcements found.</div>';
  };
  document.getElementById('announcementSearch').oninput = render;
  document.getElementById('announcementFilter').onchange = render;
  track('page_view', '/announcements');
}

async function competitionsPage() {
  const competitions = await api('/api/competitions');
  app.innerHTML = `<section class="page-hero"><div class="page-title"><h1>Competition recruitment</h1><p>Represent Wangkaphor and challenge yourself beyond the classroom</p></div></section><section class="page-content"><div class="toolbar"><input id="competitionSearch" placeholder="Search competitions"><select id="competitionFilter"><option value="">All statuses</option><option value="open">Open</option><option value="closed">Closed</option></select></div><div class="competition-grid" id="competitionGrid">${competitions.map(compCard).join('')}</div></section>`;
  document.querySelectorAll('[data-register]').forEach(btn => btn.onclick = () => registrationModal(btn.dataset.register));
  const render = () => {
    const q = document.getElementById('competitionSearch').value.toLowerCase();
    const status = document.getElementById('competitionFilter').value;
    document.getElementById('competitionGrid').innerHTML = competitions.filter(c => (!status || c.status === status) && `${c.title} ${c.description}`.toLowerCase().includes(q)).map(compCard).join('') || '<div class="empty">No competitions found.</div>';
    document.querySelectorAll('[data-register]').forEach(btn => btn.onclick = () => registrationModal(btn.dataset.register));
  };
  document.getElementById('competitionSearch').oninput = render;
  document.getElementById('competitionFilter').onchange = render;
  track('page_view', '/competitions');
}

function compCard(c) {
  return `<article class="card competition-card"><span class="pill ${c.status === 'open'?'open':''}">${escapeHtml(c.status)}</span><h3>${escapeHtml(c.title)}</h3><p>${escapeHtml(c.description || '')}</p><div class="meta"><span>Deadline: ${longDate(c.deadline)}</span><span>${c.slots} places</span></div><div class="card-actions"><small>Recruitment</small>${c.status === 'open' ? `<button class="primary-btn" data-register="${c.id}">Apply</button>` : '<button class="secondary-btn" disabled>Closed</button>'}</div></article>`;
}

function registrationModal(id) {
  openModal(`<div class="modal-head"><h2>Competition application</h2><button class="close-btn" aria-label="Close">×</button></div><form class="form-grid" id="registrationForm"><label>Full name<input name="name" required></label><div class="form-row"><label>Grade / Class<input name="grade" required></label><label>Phone<input name="phone" required></label></div><label>Email<input type="email" name="email" required></label><button class="primary-btn">Submit application</button></form>`);
  modal.querySelector('.close-btn').onclick = closeModal;
  modal.querySelector('#registrationForm').onsubmit = async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    try { await api(`/api/competitions/${id}/register`, { method:'POST', body }); closeModal(); toast('Application submitted successfully'); }
    catch (err) { toast(err.message); }
  };
}

function authModal(register = false) {
  openModal(`<div class="modal-head"><h2>${register?'Create account':'Welcome back'}</h2><button class="close-btn" aria-label="Close">×</button></div>
    <form class="form-grid" id="authForm">${register?'`<label>Full name<input name="name" required></label>`'.replace(/`/g,''):''}<label>Email<input type="email" name="email" required></label><label>Password<input type="password" name="password" required minlength="${register?6:1}"></label><button class="primary-btn">${register?'Create account':'Sign in'}</button></form><p class="auth-switch">${register?'Already have an account?':'New student?'} <button id="authSwitch">${register?'Sign in':'Create account'}</button></p>`);
  modal.querySelector('.close-btn').onclick = closeModal;
  modal.querySelector('#authSwitch').onclick = () => authModal(!register);
  modal.querySelector('#authForm').onsubmit = async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    try {
      await api(register ? '/api/auth/register' : '/api/auth/login', { method:'POST', body });
      if (register) { await authModal(false); toast('Account created. Please sign in.'); return; }
      await loadSession(); closeModal(); toast('Signed in successfully'); render();
    } catch (err) { toast(err.message); }
  };
}

async function dashboardPage() {
  if (!currentUser) { location.hash = '#/'; setTimeout(() => authModal(false), 100); return; }
  app.innerHTML = `<div class="dashboard-shell"><aside class="side-nav">
    <button data-section="overview" class="active">Overview</button><button data-section="activities">Activities</button><button data-section="announcements">Announcements</button><button data-section="competitions">Competitions</button><button data-section="registrations">Registrations</button>${currentUser.role === 'admin'?'<button data-section="users">Users</button><button data-section="settings">Settings</button><button data-section="editor">Website editor</button>':''}<button data-section="logout" style="color:#a43b3b;margin-top:12px">Sign out</button></aside><main class="dash-main" id="dashMain"></main></div>`;
  document.querySelectorAll('.side-nav button').forEach(btn => btn.onclick = () => {
    if (btn.dataset.section === 'logout') { api('/api/auth/logout',{method:'POST'}).then(async()=>{await loadSession();location.hash='#/';render();});return; }
    dashboardSection = btn.dataset.section;
    document.querySelectorAll('.side-nav button').forEach(b=>b.classList.toggle('active',b===btn));
    renderDashboard();
  });
  await renderDashboard();
  track('page_view', '/dashboard');
}

async function renderDashboard() {
  const main = document.getElementById('dashMain');
  if (!main) return;
  if (dashboardSection === 'overview') {
    const analytics = await api('/api/analytics');
    main.innerHTML = `<div class="dash-head"><h1>Dashboard overview</h1><span class="pill">${escapeHtml(currentUser.role)}</span></div><div class="dash-stats"><div class="dash-stat"><span>Visits today</span><strong>${analytics.today}</strong></div><div class="dash-stat"><span>Visits this week</span><strong>${analytics.week}</strong></div><div class="dash-stat"><span>Registered users</span><strong>${analytics.users}</strong></div><div class="dash-stat"><span>Published activities</span><strong>${analytics.activities}</strong></div></div><section class="panel"><div class="panel-head"><h2>Recent activity</h2></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Event</th><th>Page</th><th>Time</th></tr></thead><tbody>${analytics.recent.map(r=>`<tr><td>${escapeHtml(r.event)}</td><td>${escapeHtml(r.page)}</td><td>${escapeHtml(r.created_at)}</td></tr>`).join('')}</tbody></table></div></section>`;
  } else if (dashboardSection === 'activities') await dashboardActivities(main);
  else if (dashboardSection === 'announcements') await dashboardAnnouncements(main);
  else if (dashboardSection === 'competitions') await dashboardCompetitions(main);
  else if (dashboardSection === 'registrations') await dashboardRegistrations(main);
  else if (dashboardSection === 'users') await dashboardUsers(main);
  else if (dashboardSection === 'settings') await dashboardSettings(main);
  else if (dashboardSection === 'editor') await dashboardEditor(main);
}

async function dashboardActivities(main) {
  const items = await api('/api/activities');
  main.innerHTML = `<div class="dash-head"><h1>Activities</h1><button class="primary-btn" id="newActivity">+ New activity</button></div><section class="panel"><div class="table-wrap"><table class="data-table"><thead><tr><th>Title</th><th>Category</th><th>Date</th><th>Status</th><th></th></tr></thead><tbody>${items.map(i=>`<tr><td>${escapeHtml(i.title)}</td><td>${escapeHtml(i.category)}</td><td>${escapeHtml(i.date||'—')}</td><td><span class="pill">${escapeHtml(i.status)}</span></td><td><button class="icon-btn" data-edit="${i.id}">Edit</button><button class="icon-btn" data-delete="${i.id}">Delete</button></td></tr>`).join('')}</tbody></table></div></section>`;
  document.getElementById('newActivity').onclick = () => activityModal();
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>activityModal(items.find(i=>i.id==b.dataset.edit)));
  document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(confirm('Delete this activity?')){await api(`/api/activities/${b.dataset.delete}`,{method:'DELETE'});toast('Activity deleted');renderDashboard();}});
}

function activityModal(item = null) {
  openModal(`<div class="modal-head"><h2>${item?'Edit activity':'New activity'}</h2><button class="close-btn">×</button></div><form class="form-grid" id="activityForm"><label>Title<input name="title" required value="${escapeHtml(item?.title||'')}"></label><div class="form-row"><label>Category<select name="category">${['Academic','Sports','Arts','Community'].map(v=>`<option ${item?.category===v?'selected':''}>${v}</option>`).join('')}</select></label><label>Date<input type="date" name="date" value="${item?.date||''}"></label></div><label>Location<input name="location" value="${escapeHtml(item?.location||'')}"></label><label>Description<textarea name="description">${escapeHtml(item?.description||'')}</textarea></label><label>Image URL<input name="image" value="${escapeHtml(item?.image||'')}"></label><input type="hidden" name="status" value="published"><button class="primary-btn">${item?'Save changes':'Create activity'}</button></form>`);
  modal.querySelector('.close-btn').onclick=closeModal;
  modal.querySelector('#activityForm').onsubmit=async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.target));try{await api(item?`/api/activities/${item.id}`:'/api/activities',{method:item?'PUT':'POST',body});closeModal();toast('Activity saved');renderDashboard();}catch(err){toast(err.message)}};
}

async function dashboardAnnouncements(main) {
  const items = await api('/api/announcements');
  main.innerHTML=`<div class="dash-head"><h1>Announcements</h1><button class="primary-btn" id="newAnnouncement">+ New announcement</button></div><section class="panel"><div class="table-wrap"><table class="data-table"><thead><tr><th>Title</th><th>Category</th><th>Pinned</th><th></th></tr></thead><tbody>${items.map(i=>`<tr><td>${escapeHtml(i.title)}</td><td>${escapeHtml(i.category)}</td><td>${i.pinned?'Yes':'No'}</td><td><button class="icon-btn" data-edit="${i.id}">Edit</button><button class="icon-btn" data-delete="${i.id}">Delete</button></td></tr>`).join('')}</tbody></table></div></section>`;
  document.getElementById('newAnnouncement').onclick=()=>announcementModal();
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>announcementModal(items.find(i=>i.id==b.dataset.edit)));
  document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(confirm('Delete this announcement?')){await api(`/api/announcements/${b.dataset.delete}`,{method:'DELETE'});toast('Announcement deleted');renderDashboard();}});
}
function announcementModal(item=null){
  openModal(`<div class="modal-head"><h2>${item?'Edit announcement':'New announcement'}</h2><button class="close-btn">×</button></div><form class="form-grid" id="announcementForm"><label>Title<input name="title" required value="${escapeHtml(item?.title||'')}"></label><label>Category<select name="category">${['General','Academic','Sports','Student Life'].map(v=>`<option ${item?.category===v?'selected':''}>${v}</option>`).join('')}</select></label><label>Message<textarea name="body" required>${escapeHtml(item?.body||'')}</textarea></label><label><input type="checkbox" name="pinned" ${item?.pinned?'checked':''}> Pin this announcement</label><input type="hidden" name="status" value="published"><button class="primary-btn">${item?'Save changes':'Publish announcement'}</button></form>`);
  modal.querySelector('.close-btn').onclick=closeModal;
  modal.querySelector('#announcementForm').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target);const body={title:fd.get('title'),category:fd.get('category'),body:fd.get('body'),pinned:fd.has('pinned'),status:'published'};try{await api(item?`/api/announcements/${item.id}`:'/api/announcements',{method:item?'PUT':'POST',body});closeModal();toast('Announcement saved');renderDashboard();}catch(err){toast(err.message)}};
}

async function dashboardCompetitions(main){
  const items=await api('/api/competitions');
  main.innerHTML=`<div class="dash-head"><h1>Competitions</h1><button class="primary-btn" id="newCompetition">+ New competition</button></div><section class="panel"><div class="table-wrap"><table class="data-table"><thead><tr><th>Title</th><th>Deadline</th><th>Places</th><th>Status</th><th></th></tr></thead><tbody>${items.map(i=>`<tr><td>${escapeHtml(i.title)}</td><td>${escapeHtml(i.deadline||'—')}</td><td>${i.slots}</td><td><span class="pill">${escapeHtml(i.status)}</span></td><td><button class="icon-btn" data-edit="${i.id}">Edit</button><button class="icon-btn" data-delete="${i.id}">Delete</button></td></tr>`).join('')}</tbody></table></div></section>`;
  document.getElementById('newCompetition').onclick=()=>competitionModal();
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>competitionModal(items.find(i=>i.id==b.dataset.edit)));
  document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(confirm('Delete this competition?')){await api(`/api/competitions/${b.dataset.delete}`,{method:'DELETE'});toast('Competition deleted');renderDashboard();}});
}
function competitionModal(item=null){
  openModal(`<div class="modal-head"><h2>${item?'Edit competition':'New competition'}</h2><button class="close-btn">×</button></div><form class="form-grid" id="competitionForm"><label>Title<input name="title" required value="${escapeHtml(item?.title||'')}"></label><label>Description<textarea name="description">${escapeHtml(item?.description||'')}</textarea></label><div class="form-row"><label>Deadline<input type="date" name="deadline" value="${item?.deadline||''}"></label><label>Places<input type="number" min="1" name="slots" value="${item?.slots||20}"></label></div><label>Status<select name="status"><option ${item?.status==='open'?'selected':''}>open</option><option ${item?.status==='closed'?'selected':''}>closed</option></select></label><button class="primary-btn">${item?'Save changes':'Create competition'}</button></form>`);
  modal.querySelector('.close-btn').onclick=closeModal;
  modal.querySelector('#competitionForm').onsubmit=async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.target));body.slots=Number(body.slots);try{await api(item?`/api/competitions/${item.id}`:'/api/competitions',{method:item?'PUT':'POST',body});closeModal();toast('Competition saved');renderDashboard();}catch(err){toast(err.message)}};
}

async function dashboardRegistrations(main){
  const items=await api('/api/registrations');
  main.innerHTML=`<div class="dash-head"><h1>Applications</h1></div><section class="panel"><div class="table-wrap"><table class="data-table"><thead><tr><th>Applicant</th><th>Competition</th><th>Grade</th><th>Contact</th><th>Status</th></tr></thead><tbody>${items.map(i=>`<tr><td>${escapeHtml(i.name)}</td><td>${escapeHtml(i.competition_title)}</td><td>${escapeHtml(i.grade||'—')}</td><td>${escapeHtml(i.email||i.phone||'—')}</td><td><select class="registration-status" data-id="${i.id}"><option ${i.status==='pending'?'selected':''}>pending</option><option ${i.status==='approved'?'selected':''}>approved</option><option ${i.status==='rejected'?'selected':''}>rejected</option></select></td></tr>`).join('')}</tbody></table></div></section>`;
  document.querySelectorAll('.registration-status').forEach(s=>s.onchange=async()=>{await api(`/api/registrations/${s.dataset.id}/status`,{method:'PUT',body:{status:s.value}});toast('Status updated')});
}

async function dashboardUsers(main){
  const items=await api('/api/users');
  main.innerHTML=`<div class="dash-head"><h1>User management</h1><button class="primary-btn" id="newUser">+ New user</button></div><section class="panel"><div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>${items.map(i=>`<tr><td>${escapeHtml(i.name)}</td><td>${escapeHtml(i.email)}</td><td>${escapeHtml(i.role)}</td><td>${escapeHtml(i.status)}</td><td><button class="icon-btn" data-edit="${i.id}">Edit</button><button class="icon-btn" data-delete="${i.id}">Delete</button></td></tr>`).join('')}</tbody></table></div></section>`;
  document.getElementById('newUser').onclick=()=>userModal();
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>userModal(items.find(i=>i.id==b.dataset.edit)));
  document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(confirm('Delete this user?')){try{await api(`/api/users/${b.dataset.delete}`,{method:'DELETE'});toast('User deleted');renderDashboard()}catch(e){toast(e.message)}}});
}
function userModal(item=null){
  openModal(`<div class="modal-head"><h2>${item?'Edit user':'New user'}</h2><button class="close-btn">×</button></div><form class="form-grid" id="userForm"><label>Full name<input name="name" required value="${escapeHtml(item?.name||'')}"></label><label>Email<input type="email" name="email" required value="${escapeHtml(item?.email||'')}"></label>${item?'':'<label>Password<input type="password" name="password" required minlength="6"></label>'}<div class="form-row"><label>Role<select name="role">${['student','teacher','admin'].map(v=>`<option ${item?.role===v?'selected':''}>${v}</option>`).join('')}</select></label><label>Status<select name="status">${['active','inactive'].map(v=>`<option ${item?.status===v?'selected':''}>${v}</option>`).join('')}</select></label></div><button class="primary-btn">Save user</button></form>`);
  modal.querySelector('.close-btn').onclick=closeModal;
  modal.querySelector('#userForm').onsubmit=async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.target));try{await api(item?`/api/users/${item.id}`:'/api/users',{method:item?'PUT':'POST',body});closeModal();toast('User saved');renderDashboard()}catch(err){toast(err.message)}};
}

async function dashboardSettings(main){
  const s=await api('/api/settings');
  main.innerHTML=`<div class="dash-head"><h1>Website settings</h1></div><section class="panel"><form class="form-grid" id="settingsForm"><label>School name<input name="school_name" value="${escapeHtml(s.school_name||'')}"></label><label>Tagline<input name="school_tagline" value="${escapeHtml(s.school_tagline||'')}"></label><label>Hero title<input name="hero_title" value="${escapeHtml(s.hero_title||'')}"></label><label>Hero description<textarea name="hero_text">${escapeHtml(s.hero_text||'')}</textarea></label><button class="primary-btn" style="max-width:220px">Save settings</button></form></section>`;
  modal.querySelector('form');
  document.getElementById('settingsForm').onsubmit=async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.target));try{await api('/api/settings',{method:'PUT',body});await loadSettings();toast('Settings saved')}catch(err){toast(err.message)}};
}

async function dashboardEditor(main){
  main.innerHTML=`<div class="dash-head"><h1>Website editor</h1><span class="save-status" id="saveStatus">All changes saved</span></div><div class="editor"><aside class="editor-sidebar"><div class="editor-tools"><button class="active" data-tool="text">Text</button><button data-tool="image">Image</button><button data-tool="button">Button</button><button data-tool="section">Section</button></div></aside><section class="editor-canvas"><div class="editor-page" id="editorPage"><span class="eyebrow">Wangkaphor School</span><h2 id="editorTitle">${escapeHtml(settings.hero_title||'Learn with purpose. Lead with character.')}</h2><p id="editorText">${escapeHtml(settings.hero_text||'A caring learning community where every student discovers their strengths and prepares for the future.')}</p><button class="primary-btn" id="editorButton">Explore school life</button></div></section><aside class="editor-inspector"><strong>Element settings</strong><label>Title<textarea id="editorTitleInput">${escapeHtml(settings.hero_title||'')}</textarea></label><label>Description<textarea id="editorTextInput">${escapeHtml(settings.hero_text||'')}</textarea></label><label>Background color<input type="color" id="editorColor" value="#123a66"></label></aside></div>`;
  const title=document.getElementById('editorTitle'),text=document.getElementById('editorText');
  let timer;
  const save=async()=>{
    document.getElementById('saveStatus').textContent='Saving…';
    clearTimeout(timer);
    timer=setTimeout(async()=>{try{await api('/api/editor/pages/home',{method:'PUT',body:{title:document.getElementById('editorTitleInput').value,content:{text:document.getElementById('editorTextInput').value,color:document.getElementById('editorColor').value}}});await api('/api/settings',{method:'PUT',body:{hero_title:document.getElementById('editorTitleInput').value,hero_text:document.getElementById('editorTextInput').value}});await loadSettings();document.getElementById('saveStatus').textContent='Saved automatically'}catch(e){document.getElementById('saveStatus').textContent='Save failed'}},500);
  };
  document.getElementById('editorTitleInput').oninput=e=>{title.textContent=e.target.value;save()};
  document.getElementById('editorTextInput').oninput=e=>{text.textContent=e.target.value;save()};
  document.getElementById('editorColor').oninput=e=>{document.querySelector('.editor-page').style.background=`linear-gradient(135deg,${e.target.value},#edf4f8)`;save()};
  document.querySelectorAll('.editor-tools button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.editor-tools button').forEach(x=>x.classList.remove('active'));b.classList.add('active');toast(`${b.textContent} tool selected`)});
}

async function track(event, page) {
  try { await api('/api/analytics/event', { method:'POST', body:{event,page} }); } catch {}
}

async function render() {
  await loadSession();
  document.querySelectorAll('.main-nav a').forEach(a=>a.classList.toggle('active',a.dataset.route===location.hash.slice(1).replace(/#.*/,'' ) || (location.hash===''&&a.dataset.route==='/')));
  document.getElementById('mainNav').classList.remove('open');
  const route=location.hash.slice(1).split('?')[0] || '/';
  if(route==='/' ) await homePage();
  else if(route==='activities') await activitiesPage();
  else if(route.startsWith('/activities')) await activitiesPage();
  else if(route.startsWith('/announcements')) await announcementsPage();
  else if(route.startsWith('/competitions')) await competitionsPage();
  else if(route.startsWith('/dashboard')) await dashboardPage();
  else await homePage();
}

document.getElementById('authButton').onclick=()=>currentUser?location.hash='#/dashboard':authModal(false);
document.getElementById('menuToggle').onclick=()=>document.getElementById('mainNav').classList.toggle('open');
window.addEventListener('hashchange',render);
window.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});

(async()=>{await loadSettings();await render();})();
