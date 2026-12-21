// Dashboard, statistics, search/filter, and Bootstrap modal CRUD
(function initDashboardModule() {
  const authView = document.getElementById('auth-view');
  const appView = document.getElementById('app-view');

  const state = {
    user: null,
    applications: [],
    search: '',
    status: 'All',
    sort: 'newest',
    pendingDeleteId: null,
  };

  // Elements
  const userNameEl = document.getElementById('user-name');
  const userEmailEl = document.getElementById('user-email');
  const userAvatarEl = document.getElementById('user-avatar');
  const logoutBtn = document.getElementById('logout-btn');

  const statTotal = document.getElementById('stat-total');
  const statApplied = document.getElementById('stat-applied');
  const statInterview = document.getElementById('stat-interview');
  const statSelected = document.getElementById('stat-selected');
  const statRejected = document.getElementById('stat-rejected');
  const metricResponse = document.getElementById('metric-response-rate');
  const metricInterview = document.getElementById('metric-interview-rate');
  const metricSelection = document.getElementById('metric-selection-rate');
  const pipelineSummary = document.getElementById('pipeline-summary');

  const barApplied = document.getElementById('bar-applied');
  const barInterview = document.getElementById('bar-interview');
  const barSelected = document.getElementById('bar-selected');
  const barRejected = document.getElementById('bar-rejected');

  const searchInput = document.getElementById('search-input');
  const sortSelect = document.getElementById('sort-select');
  const clearFiltersBtn = document.getElementById('clear-filters-btn');
  const statusPills = document.querySelectorAll('#status-pills .pill');
  const statCards = document.querySelectorAll('[data-status-filter]');

  const STATUS_SELECT_CLASSES = {
    Applied: 'bg-primary-subtle text-primary-emphasis border-primary-subtle',
    Interview: 'bg-warning-subtle text-warning-emphasis border-warning-subtle',
    Selected: 'bg-success-subtle text-success-emphasis border-success-subtle',
    Rejected: 'bg-danger-subtle text-danger-emphasis border-danger-subtle',
  };

  const resultsCount = document.getElementById('results-count');
  const loadingState = document.getElementById('loading-state');
  const emptyState = document.getElementById('empty-state');
  const emptyTitle = document.getElementById('empty-title');
  const emptyDesc = document.getElementById('empty-description');
  const emptyAddBtn = document.getElementById('empty-add-btn');
  const tableWrap = document.getElementById('applications-table-wrap');
  const tbody = document.getElementById('applications-tbody');

  // Bootstrap Modals
  const appModalEl = document.getElementById('application-modal');
  const appModal = window.bootstrap ? new window.bootstrap.Modal(appModalEl) : null;
  const modalTitle = document.getElementById('modal-title');
  const modalError = document.getElementById('modal-error');
  const appForm = document.getElementById('application-form');
  const appIdInput = document.getElementById('app-id');
  const appCompanyInput = document.getElementById('app-company');
  const appPositionInput = document.getElementById('app-position');
  const appStatusInput = document.getElementById('app-status');
  const appJobTypeInput = document.getElementById('app-job-type');
  const appLocationInput = document.getElementById('app-location');
  const appSalaryInput = document.getElementById('app-salary');
  const appDateInput = document.getElementById('app-date');
  const appUrlInput = document.getElementById('app-url');
  const appNotesInput = document.getElementById('app-notes');
  const appResumeInput = document.getElementById('app-resume');
  const resumeFeedback = document.getElementById('resume-feedback');
  const modalUploadResumeBtn = document.getElementById('modal-upload-resume-btn');
  const currentResumeBox = document.getElementById('current-resume-box');
  const currentResumeName = document.getElementById('current-resume-name');
  const currentResumeSize = document.getElementById('current-resume-size');
  const modalDownloadResumeBtn = document.getElementById('modal-download-resume-btn');
  const modalRemoveResumeBtn = document.getElementById('modal-remove-resume-btn');
  const saveAppBtn = document.getElementById('save-application-btn');

  const deleteModalEl = document.getElementById('delete-modal');
  const deleteModal = window.bootstrap ? new window.bootstrap.Modal(deleteModalEl) : null;
  const deleteTargetLabel = document.getElementById('delete-target-label');
  const confirmDeleteBtn = document.getElementById('confirm-delete-btn');

  const resumePreviewModalEl = document.getElementById('resume-preview-modal');
  const resumePreviewModal = window.bootstrap ? new window.bootstrap.Modal(resumePreviewModalEl) : null;
  const resumePreviewTitle = document.getElementById('resume-preview-title');
  const resumePreviewLoading = document.getElementById('resume-preview-loading');
  const resumePreviewFrame = document.getElementById('resume-preview-frame');
  const resumePreviewWordFallback = document.getElementById('resume-preview-word-fallback');
  const resumePreviewWordName = document.getElementById('resume-preview-word-name');
  const resumePreviewWordDownloadBtn = document.getElementById('resume-preview-word-download-btn');
  const resumePreviewNewTabBtn = document.getElementById('resume-preview-newtab-btn');
  const resumePreviewDownloadBtn = document.getElementById('resume-preview-download-btn');

  let activePreviewObjectUrl = null;
  let activePreviewApp = null;

  const toastContainer = document.getElementById('toast-container');

  function showToast(message, type = 'default') {
    const bgClass =
      type === 'success' ? 'text-bg-success' : type === 'error' ? 'text-bg-danger' : 'text-bg-dark';

    const toastEl = document.createElement('div');
    toastEl.className = `toast align-items-center border-0 ${bgClass}`;
    toastEl.setAttribute('role', 'alert');
    toastEl.innerHTML = `
      <div class="d-flex">
        <div class="toast-body fw-medium">${escapeHtml(message)}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
      </div>
    `;
    toastContainer.appendChild(toastEl);

    if (window.bootstrap) {
      const toast = new window.bootstrap.Toast(toastEl, { delay: 3200 });
      toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
      toast.show();
    } else {
      setTimeout(() => toastEl.remove(), 3200);
    }
  }
  window.showToast = showToast;

  function formatFileSize(bytes) {
    const size = Number(bytes || 0);
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  }

  function getResumeBadgeLabel(filename) {
    const parts = String(filename || '').split('.');
    if (parts.length < 2) return 'FILE';
    return parts.pop().toUpperCase();
  }

  function isValidResumeFile(file) {
    const name = String(file.name || '').toLowerCase();
    const validExt = name.endsWith('.pdf') || name.endsWith('.doc') || name.endsWith('.docx');
    if (!validExt) {
      return 'Only PDF (.pdf) and Word (.doc, .docx) files are allowed.';
    }
    if (file.size === 0) {
      return 'Selected resume file is empty.';
    }
    if (file.size > 5 * 1024 * 1024) {
      return 'Resume file size cannot exceed 5 MB.';
    }
    return null;
  }

  const DEFAULT_RESUME_HELP = 'Upload a .pdf, .doc, or .docx file (max 5 MB). Saved resumes can be downloaded anytime.';

  function setResumeFeedback(message, tone = 'muted') {
    resumeFeedback.textContent = message;
    resumeFeedback.classList.toggle('text-danger', tone === 'error');
    resumeFeedback.classList.toggle('text-success', tone === 'success');
    resumeFeedback.classList.toggle('text-primary', tone === 'info');
  }

  function syncResumeUploadButton() {
    const hasEditId = Boolean(appIdInput.value);
    const hasFile = Boolean(appResumeInput.files && appResumeInput.files[0]);
    modalUploadResumeBtn.classList.toggle('d-none', !(hasEditId && hasFile));
  }

  function renderCurrentResumeBox(application) {
    if (application && application.resume) {
      currentResumeName.textContent = application.resume.originalName;
      currentResumeSize.textContent = `(${formatFileSize(application.resume.size)})`;
      currentResumeBox.classList.remove('d-none');
    } else {
      currentResumeName.textContent = '';
      currentResumeSize.textContent = '';
      currentResumeBox.classList.add('d-none');
    }
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(url) {
    if (!url) return '';
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href;
      }
      return '';
    } catch {
      return '';
    }
  }

  function formatDate(dateVal) {
    if (!dateVal) return '—';
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  function toDateInputValue(dateVal) {
    const d = dateVal ? new Date(dateVal) : new Date();
    if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
    return d.toISOString().slice(0, 10);
  }

  function getInitials(text) {
    const parts = String(text || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function syncFilterUI() {
    statusPills.forEach((pill) => {
      const isActive = pill.dataset.status === state.status;
      pill.classList.toggle('active', isActive);
      pill.classList.toggle('btn-primary', isActive);
      pill.classList.toggle('btn-outline-secondary', !isActive);
    });
    statCards.forEach((card) => {
      const isActive = card.dataset.statusFilter === state.status;
      card.classList.toggle('bg-body-secondary', isActive);
      card.classList.toggle('shadow', isActive);
      card.classList.toggle('shadow-sm', !isActive);
    });
    const hasFilter = Boolean(state.search) || state.status !== 'All' || state.sort !== 'newest';
    clearFiltersBtn.classList.toggle('d-none', !hasFilter);
  }

  function renderStats(stats) {
    const total = stats.total || 0;
    statTotal.textContent = total;
    statApplied.textContent = stats.applied || 0;
    statInterview.textContent = stats.interview || 0;
    statSelected.textContent = stats.selected || 0;
    statRejected.textContent = stats.rejected || 0;

    metricResponse.textContent = `${stats.responseRate || 0}%`;
    metricInterview.textContent = `${stats.interviewRate || 0}%`;
    metricSelection.textContent = `${stats.selectionRate || 0}%`;

    if (total === 0) {
      pipelineSummary.textContent = 'Add your first application to view conversion insights.';
      barApplied.style.width = '0%';
      barInterview.style.width = '0%';
      barSelected.style.width = '0%';
      barRejected.style.width = '0%';
      return;
    }

    const pct = (count) => `${((count / total) * 100).toFixed(2)}%`;
    barApplied.style.width = pct(stats.applied || 0);
    barInterview.style.width = pct(stats.interview || 0);
    barSelected.style.width = pct(stats.selected || 0);
    barRejected.style.width = pct(stats.rejected || 0);

    pipelineSummary.textContent = `Tracking ${total} total application${total === 1 ? '' : 's'} — ${stats.interview || 0} in interview stage, ${stats.selected || 0} selected.`;
  }

  function renderApplications(applications) {
    state.applications = applications;
    const count = applications.length;
    resultsCount.textContent = `${count} application${count === 1 ? '' : 's'}`;

    if (count === 0) {
      tableWrap.classList.add('d-none');
      emptyState.classList.remove('d-none');

      const filtered = Boolean(state.search) || state.status !== 'All';
      emptyTitle.textContent = filtered ? 'No matching applications found' : 'No job applications yet';
      emptyDesc.textContent = filtered
        ? 'Try adjusting your search keyword or status filter.'
        : 'Start tracking your job hunt by adding your first application.';
      emptyAddBtn.classList.toggle('d-none', filtered);
      tbody.innerHTML = '';
      return;
    }

    emptyState.classList.add('d-none');
    tableWrap.classList.remove('d-none');

    tbody.innerHTML = applications
      .map((app) => {
        const safeCompany = escapeHtml(app.company);
        const safePosition = escapeHtml(app.position);
        const safeLocation = escapeHtml(app.location);
        const safeSalary = escapeHtml(app.salary);
        const safeJobType = escapeHtml(app.jobType || 'Full-time');
        const safeNotes = escapeHtml(app.notes);
        const safeUrl = sanitizeUrl(app.jobUrl);
        const initials = escapeHtml(getInitials(app.company));
        const statusTone = STATUS_SELECT_CLASSES[app.status] || STATUS_SELECT_CLASSES.Applied;

        return `
          <tr data-id="${escapeHtml(app.id)}">
            <td>
              <div class="d-flex align-items-center gap-3">
                <div class="bg-primary-subtle text-primary rounded-3 fw-bold d-inline-flex align-items-center justify-content-center flex-shrink-0 small" style="width: 38px; height: 38px;">${initials}</div>
                <div>
                  <div class="fw-bold d-flex align-items-center gap-2">
                    <span>${safeCompany}</span>
                    ${safeUrl ? `<a class="link-primary small text-decoration-none fw-semibold" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">Link ↗</a>` : ''}
                  </div>
                  <div class="text-secondary small">${safePosition}</div>
                </div>
              </div>
            </td>
            <td>
              <div class="d-flex flex-column gap-1 small">
                <span class="badge text-bg-light border text-dark w-auto align-self-start">${safeJobType}</span>
                ${safeLocation ? `<span>${safeLocation}</span>` : ''}
                ${safeSalary ? `<span class="text-secondary">${safeSalary}</span>` : ''}
              </div>
            </td>
            <td class="small">${escapeHtml(formatDate(app.appliedDate))}</td>
            <td>
              <select class="form-select form-select-sm rounded-pill w-auto fw-semibold ${statusTone}" style="min-width: 126px;" data-action="status" data-id="${escapeHtml(app.id)}" aria-label="Change status for ${safeCompany}">
                ${['Applied', 'Interview', 'Selected', 'Rejected']
                  .map((st) => `<option value="${st}" ${app.status === st ? 'selected' : ''}>${st}</option>`)
                  .join('')}
              </select>
            </td>
            <td>
              <div class="text-truncate small text-secondary" style="max-width: 240px;" title="${safeNotes}">${safeNotes || '—'}</div>
            </td>
            <td>
              ${
                app.resume
                  ? `<div class="d-flex flex-column align-items-start gap-1">
                      <button type="button" class="btn btn-link btn-sm p-0 text-start text-decoration-none fw-semibold text-truncate" style="max-width: 170px;" data-action="view-resume" data-id="${escapeHtml(app.id)}" title="Click to view ${escapeHtml(app.resume.originalName)}">${escapeHtml(app.resume.originalName)}</button>
                      <button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 text-nowrap" style="font-size: 0.75rem;" data-action="download-resume" data-id="${escapeHtml(app.id)}" title="Download ${escapeHtml(app.resume.originalName)}">Download ${escapeHtml(getResumeBadgeLabel(app.resume.originalName))}</button>
                    </div>`
                  : `<button type="button" class="btn btn-outline-secondary btn-sm text-nowrap" data-action="upload-resume" data-id="${escapeHtml(app.id)}">Upload</button>`
              }
            </td>
            <td class="text-end">
              <div class="btn-group btn-group-sm">
                <button type="button" class="btn btn-outline-secondary" data-action="edit" data-id="${escapeHtml(app.id)}">Edit</button>
                <button type="button" class="btn btn-outline-danger" data-action="delete" data-id="${escapeHtml(app.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  async function refreshStats() {
    const stats = await window.api.getStats();
    renderStats(stats);
  }

  async function refreshApplications() {
    loadingState.classList.remove('d-none');
    tableWrap.classList.add('d-none');
    emptyState.classList.add('d-none');

    try {
      const data = await window.api.getApplications({
        search: state.search,
        status: state.status,
        sort: state.sort,
      });
      renderApplications(data.applications || []);
    } catch (err) {
      showToast(err.message || 'Failed to load applications', 'error');
    } finally {
      loadingState.classList.add('d-none');
    }
  }

  async function refreshAll() {
    syncFilterUI();
    await Promise.all([refreshStats(), refreshApplications()]);
  }

  let focusResumeOnOpen = false;

  function openApplicationModal(application = null, { focusResume = false } = {}) {
    focusResumeOnOpen = focusResume;
    modalError.classList.add('d-none');
    modalError.textContent = '';
    setResumeFeedback(DEFAULT_RESUME_HELP);

    if (application) {
      modalTitle.textContent = 'Edit Job Application';
      saveAppBtn.textContent = 'Update Application';
      appIdInput.value = application.id;
      appCompanyInput.value = application.company || '';
      appPositionInput.value = application.position || '';
      appStatusInput.value = application.status || 'Applied';
      appJobTypeInput.value = application.jobType || 'Full-time';
      appLocationInput.value = application.location || '';
      appSalaryInput.value = application.salary || '';
      appDateInput.value = toDateInputValue(application.appliedDate);
      appUrlInput.value = application.jobUrl || '';
      appNotesInput.value = application.notes || '';
      appResumeInput.value = '';
      renderCurrentResumeBox(application);
    } else {
      modalTitle.textContent = 'Add Job Application';
      saveAppBtn.textContent = 'Save Application';
      appForm.reset();
      appIdInput.value = '';
      appStatusInput.value = 'Applied';
      appJobTypeInput.value = 'Full-time';
      appDateInput.value = toDateInputValue();
      appResumeInput.value = '';
      renderCurrentResumeBox(null);
    }

    syncResumeUploadButton();
    if (appModal) appModal.show();
  }

  appModalEl.addEventListener('shown.bs.modal', () => {
    if (focusResumeOnOpen) {
      appResumeInput.focus();
      appResumeInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      focusResumeOnOpen = false;
    } else {
      appCompanyInput.focus();
    }
  });

  function openDeleteModal(application) {
    state.pendingDeleteId = application.id;
    deleteTargetLabel.textContent = `${application.company} (${application.position})`;
    if (deleteModal) deleteModal.show();
  }

  // Modal Triggers
  document.getElementById('open-add-modal-btn').addEventListener('click', () => openApplicationModal());
  document.getElementById('empty-add-btn').addEventListener('click', () => openApplicationModal());

  // Save (Create / Update) Application
  appForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    modalError.classList.add('d-none');

    const payload = {
      company: appCompanyInput.value.trim(),
      position: appPositionInput.value.trim(),
      status: appStatusInput.value,
      jobType: appJobTypeInput.value,
      location: appLocationInput.value.trim(),
      salary: appSalaryInput.value.trim(),
      appliedDate: appDateInput.value || undefined,
      jobUrl: appUrlInput.value.trim(),
      notes: appNotesInput.value.trim(),
    };

    if (!payload.company || !payload.position) {
      modalError.textContent = 'Company name and position are required.';
      modalError.classList.remove('d-none');
      return;
    }

    const selectedResume = appResumeInput.files && appResumeInput.files[0] ? appResumeInput.files[0] : null;
    if (selectedResume) {
      const resumeErr = isValidResumeFile(selectedResume);
      if (resumeErr) {
        setResumeFeedback(resumeErr, 'error');
        modalError.textContent = resumeErr;
        modalError.classList.remove('d-none');
        modalError.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        showToast(resumeErr, 'error');
        return;
      }
    }

    const editId = appIdInput.value;
    saveAppBtn.disabled = true;
    saveAppBtn.textContent = editId ? 'Updating...' : 'Saving...';

    let savedId = editId;
    try {
      if (editId) {
        await window.api.updateApplication(editId, payload);
      } else {
        const created = await window.api.createApplication(payload);
        savedId = created.application.id;
      }

      if (selectedResume && savedId) {
        try {
          await window.api.uploadResume(savedId, selectedResume);
        } catch (uploadErr) {
          appIdInput.value = savedId;
          modalTitle.textContent = 'Edit Job Application';
          syncResumeUploadButton();
          await refreshAll();
          const msg = `Application saved, but resume upload failed: ${uploadErr.message}`;
          setResumeFeedback(uploadErr.message, 'error');
          modalError.textContent = msg;
          modalError.classList.remove('d-none');
          modalError.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          showToast(uploadErr.message, 'error');
          return;
        }
      }

      showToast(editId ? 'Application updated.' : 'Application added.', 'success');
      if (appModal) appModal.hide();
      await refreshAll();
    } catch (err) {
      modalError.textContent = err.message || 'Could not save application.';
      modalError.classList.remove('d-none');
      modalError.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } finally {
      saveAppBtn.disabled = false;
      saveAppBtn.textContent = appIdInput.value ? 'Update Application' : 'Save Application';
    }
  });

  // Immediate feedback when selecting a resume file
  appResumeInput.addEventListener('change', () => {
    const file = appResumeInput.files && appResumeInput.files[0] ? appResumeInput.files[0] : null;
    if (!file) {
      setResumeFeedback(DEFAULT_RESUME_HELP);
      syncResumeUploadButton();
      return;
    }

    const err = isValidResumeFile(file);
    if (err) {
      setResumeFeedback(err, 'error');
      modalUploadResumeBtn.classList.add('d-none');
      return;
    }

    if (appIdInput.value) {
      setResumeFeedback(`Selected: ${file.name} (${formatFileSize(file.size)}). Click Upload or Update Application.`, 'info');
    } else {
      setResumeFeedback(`Selected: ${file.name} (${formatFileSize(file.size)}). Click Save Application to upload.`, 'info');
    }
    syncResumeUploadButton();
  });

  // Dedicated Upload button for existing applications
  modalUploadResumeBtn.addEventListener('click', async () => {
    const id = Number(appIdInput.value);
    const file = appResumeInput.files && appResumeInput.files[0] ? appResumeInput.files[0] : null;
    if (!id || !file) return;

    const validationErr = isValidResumeFile(file);
    if (validationErr) {
      setResumeFeedback(validationErr, 'error');
      showToast(validationErr, 'error');
      return;
    }

    modalUploadResumeBtn.disabled = true;
    modalUploadResumeBtn.textContent = 'Uploading...';
    modalError.classList.add('d-none');

    try {
      const data = await window.api.uploadResume(id, file);
      appResumeInput.value = '';
      renderCurrentResumeBox(data.application);
      setResumeFeedback('Resume uploaded successfully.', 'success');
      syncResumeUploadButton();
      showToast('Resume uploaded.', 'success');
      await refreshAll();
    } catch (err) {
      setResumeFeedback(err.message || 'Resume upload failed.', 'error');
      modalError.textContent = err.message || 'Resume upload failed.';
      modalError.classList.remove('d-none');
      showToast(err.message || 'Resume upload failed.', 'error');
    } finally {
      modalUploadResumeBtn.disabled = false;
      modalUploadResumeBtn.textContent = 'Upload';
    }
  });

  function clearPreviewResources() {
    resumePreviewFrame.src = 'about:blank';
    resumePreviewFrame.classList.add('d-none');
    resumePreviewWordFallback.classList.add('d-none');
    resumePreviewNewTabBtn.classList.add('d-none');
    resumePreviewNewTabBtn.removeAttribute('href');
    if (activePreviewObjectUrl) {
      URL.revokeObjectURL(activePreviewObjectUrl);
      activePreviewObjectUrl = null;
    }
    activePreviewApp = null;
  }

  async function openResumeViewer(application) {
    if (!application || !application.resume) return;
    clearPreviewResources();
    activePreviewApp = application;
    resumePreviewTitle.textContent = application.resume.originalName;
    resumePreviewLoading.classList.remove('d-none');
    if (resumePreviewModal) resumePreviewModal.show();

    try {
      const { objectUrl, filename, isPdf } = await window.api.openResumePreview(
        application.id,
        application.resume.originalName
      );
      activePreviewObjectUrl = objectUrl;
      resumePreviewLoading.classList.add('d-none');

      if (isPdf) {
        resumePreviewFrame.src = objectUrl;
        resumePreviewFrame.classList.remove('d-none');
        resumePreviewNewTabBtn.href = objectUrl;
        resumePreviewNewTabBtn.classList.remove('d-none');
      } else {
        resumePreviewWordName.textContent = `${filename} (${formatFileSize(application.resume.size)})`;
        resumePreviewWordFallback.classList.remove('d-none');
      }
    } catch (err) {
      resumePreviewLoading.classList.add('d-none');
      if (resumePreviewModal) resumePreviewModal.hide();
      showToast(err.message || 'Failed to open resume preview', 'error');
    }
  }

  resumePreviewModalEl.addEventListener('hidden.bs.modal', clearPreviewResources);

  async function triggerActivePreviewDownload() {
    if (!activePreviewApp || !activePreviewApp.resume) return;
    try {
      await window.api.downloadResume(activePreviewApp.id, activePreviewApp.resume.originalName);
    } catch (err) {
      showToast(err.message || 'Failed to download resume', 'error');
    }
  }

  resumePreviewDownloadBtn.addEventListener('click', triggerActivePreviewDownload);
  resumePreviewWordDownloadBtn.addEventListener('click', triggerActivePreviewDownload);

  // Download / View / Remove resume inside Edit modal
  currentResumeName.addEventListener('click', () => {
    const id = Number(appIdInput.value);
    const app = state.applications.find((item) => item.id === id);
    if (!app || !app.resume) return;
    openResumeViewer(app);
  });

  modalDownloadResumeBtn.addEventListener('click', async () => {
    const id = Number(appIdInput.value);
    const app = state.applications.find((item) => item.id === id);
    if (!id || !app || !app.resume) return;
    try {
      await window.api.downloadResume(id, app.resume.originalName);
    } catch (err) {
      showToast(err.message || 'Failed to download resume', 'error');
    }
  });

  modalRemoveResumeBtn.addEventListener('click', async () => {
    const id = Number(appIdInput.value);
    if (!id) return;
    modalRemoveResumeBtn.disabled = true;
    try {
      const data = await window.api.deleteResume(id);
      renderCurrentResumeBox(data.application);
      showToast('Resume removed.', 'success');
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Failed to remove resume', 'error');
    } finally {
      modalRemoveResumeBtn.disabled = false;
    }
  });

  // Confirm Delete
  confirmDeleteBtn.addEventListener('click', async () => {
    if (!state.pendingDeleteId) return;
    confirmDeleteBtn.disabled = true;
    confirmDeleteBtn.textContent = 'Deleting...';

    try {
      await window.api.deleteApplication(state.pendingDeleteId);
      state.pendingDeleteId = null;
      if (deleteModal) deleteModal.hide();
      showToast('Application deleted.', 'success');
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Failed to delete application', 'error');
    } finally {
      confirmDeleteBtn.disabled = false;
      confirmDeleteBtn.textContent = 'Delete';
    }
  });

  // Table Actions (Inline Status, Edit, Delete)
  tbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const app = state.applications.find((item) => item.id === id);
    if (!app) return;

    if (btn.dataset.action === 'edit') {
      openApplicationModal(app);
    } else if (btn.dataset.action === 'upload-resume') {
      openApplicationModal(app, { focusResume: true });
    } else if (btn.dataset.action === 'view-resume' && app.resume) {
      openResumeViewer(app);
    } else if (btn.dataset.action === 'delete') {
      openDeleteModal(app);
    } else if (btn.dataset.action === 'download-resume' && app.resume) {
      btn.disabled = true;
      window.api
        .downloadResume(app.id, app.resume.originalName)
        .catch((err) => showToast(err.message || 'Failed to download resume', 'error'))
        .finally(() => {
          btn.disabled = false;
        });
    }
  });

  tbody.addEventListener('change', async (e) => {
    const select = e.target.closest('select[data-action="status"]');
    if (!select) return;

    const id = Number(select.dataset.id);
    const newStatus = select.value;
    const app = state.applications.find((item) => item.id === id);
    const previousStatus = app ? app.status : 'Applied';

    select.disabled = true;
    try {
      await window.api.updateApplication(id, { status: newStatus });
      showToast(`Status updated to ${newStatus}.`, 'success');
      await refreshAll();
    } catch (err) {
      select.value = previousStatus;
      showToast(err.message || 'Failed to update status', 'error');
    } finally {
      select.disabled = false;
    }
  });

  // Search with debounce
  let searchTimer = null;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = searchInput.value.trim();
      syncFilterUI();
      refreshApplications();
    }, 250);
  });

  // Status filter pills
  statusPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      state.status = pill.dataset.status;
      syncFilterUI();
      refreshApplications();
    });
  });

  // Clicking dashboard stat cards filters by status
  statCards.forEach((card) => {
    card.addEventListener('click', () => {
      state.status = card.dataset.statusFilter;
      syncFilterUI();
      refreshApplications();
    });
  });

  // Sort select
  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    syncFilterUI();
    refreshApplications();
  });

  // Reset filters
  clearFiltersBtn.addEventListener('click', () => {
    state.search = '';
    state.status = 'All';
    state.sort = 'newest';
    searchInput.value = '';
    sortSelect.value = 'newest';
    syncFilterUI();
    refreshApplications();
  });

  // Logout
  function logout(message) {
    window.api.clearSession();
    state.user = null;
    state.applications = [];
    window.showAuthScreen();
    if (message) {
      showToast(message);
    }
  }

  logoutBtn.addEventListener('click', () => logout('You have been logged out.'));
  window.onAuthExpired = () => logout('Session expired. Please log in again.');

  window.showDashboard = async function showDashboard(user) {
    state.user = user;
    userNameEl.textContent = user.name || 'User';
    userEmailEl.textContent = user.email || '';
    userAvatarEl.textContent = getInitials(user.name || user.email || 'U');

    authView.classList.add('d-none');
    appView.classList.remove('d-none');

    await refreshAll();
  };

  // Bootstrap session on page load
  async function bootstrap() {
    const token = window.api.getToken();
    if (!token) {
      window.showAuthScreen();
      return;
    }

    try {
      const data = await window.api.me();
      await window.showDashboard(data.user);
    } catch {
      window.api.clearSession();
      window.showAuthScreen();
    }
  }

  bootstrap();
})();
