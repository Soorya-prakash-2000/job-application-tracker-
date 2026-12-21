// Authentication UI logic (Login & Registration)
(function initAuthModule() {
  const authView = document.getElementById('auth-view');
  const appView = document.getElementById('app-view');
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const authError = document.getElementById('auth-error');

  function showAuthError(message) {
    authError.textContent = message;
    authError.classList.remove('d-none');
  }

  function clearAuthError() {
    authError.textContent = '';
    authError.classList.add('d-none');
  }

  function switchTab(mode) {
    clearAuthError();
    const isLogin = mode === 'login';
    tabLogin.classList.toggle('active', isLogin);
    tabLogin.setAttribute('aria-selected', String(isLogin));
    tabRegister.classList.toggle('active', !isLogin);
    tabRegister.setAttribute('aria-selected', String(!isLogin));
    loginForm.classList.toggle('d-none', !isLogin);
    registerForm.classList.toggle('d-none', isLogin);
  }

  tabLogin.addEventListener('click', () => switchTab('login'));
  tabRegister.addEventListener('click', () => switchTab('register'));

  // Toggle password visibility
  document.querySelectorAll('.toggle-password').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const input = document.getElementById(targetId);
      if (!input) return;
      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';
      btn.textContent = isPassword ? 'Hide' : 'Show';
    });
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAuthError();

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
      showAuthError('Please enter your email and password.');
      return;
    }

    const submitBtn = document.getElementById('login-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';

    try {
      const data = await window.api.login({ email, password });
      window.api.setSession(data.token, data.user);
      loginForm.reset();
      window.showDashboard(data.user);
      window.showToast(`Welcome back, ${data.user.name}!`, 'success');
    } catch (err) {
      showAuthError(err.message);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAuthError();

    const name = document.getElementById('register-name').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;

    if (!name || !email || !password) {
      showAuthError('All fields are required.');
      return;
    }

    if (password.length < 6) {
      showAuthError('Password must be at least 6 characters.');
      return;
    }

    const submitBtn = document.getElementById('register-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating account...';

    try {
      const data = await window.api.register({ name, email, password });
      window.api.setSession(data.token, data.user);
      registerForm.reset();
      window.showDashboard(data.user);
      window.showToast('Account created! Start tracking your applications.', 'success');
    } catch (err) {
      showAuthError(err.message);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Account';
    }
  });

  window.showAuthScreen = function showAuthScreen() {
    appView.classList.add('d-none');
    authView.classList.remove('d-none');
    clearAuthError();
  };
})();
