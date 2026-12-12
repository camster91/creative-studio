// Shared behaviour for the sign-up and sign-in pages.
// Both pages ask for a magic link with POST /signup (it works for new and
// returning emails; accounts are only created when a link is opened).
(function () {
  'use strict';

  var SESSION_KEY = 'photogen_session';
  var RETURN_KEY = 'photogen_return_path';
  // Only these same-site pages can be returned to after sign-in.
  var RETURN_PATHS = ['/shoot', '/campaigns', '/app', '/settings/billing'];
  var DEFAULT_RETURN = '/shoot';

  function safePath(path) {
    return RETURN_PATHS.indexOf(path) >= 0 ? path : '';
  }

  // Remember the app page the visitor came from, so the sign-in link can
  // bring them back to it. Ignores other sites and unknown pages.
  function rememberReturnPath() {
    try {
      if (!document.referrer) return;
      var ref = new URL(document.referrer);
      if (ref.origin !== window.location.origin) return;
      var path = safePath(ref.pathname);
      if (path) localStorage.setItem(RETURN_KEY, path);
    } catch (e) { /* storage or URL unavailable: fall back to the default */ }
  }

  function takeReturnPath() {
    var path = '';
    try {
      path = safePath(localStorage.getItem(RETURN_KEY) || '');
      localStorage.removeItem(RETURN_KEY);
    } catch (e) { /* ignore */ }
    return path || DEFAULT_RETURN;
  }

  function looksLikeEmail(value) {
    var at = value.indexOf('@');
    return at > 0 && value.slice(at + 1).indexOf('.') > 0 && !/\s/.test(value);
  }

  function readJson(response) {
    return response.json().catch(function () { return {}; });
  }

  function requestErrorMessage(status, body) {
    if (status === 400) return 'Enter a valid email address, like you@brand.com.';
    if (status === 429) return 'Too many tries. Wait a minute, then try again.';
    if (status === 503) return 'We can’t send sign-in links right now. Try again in a few minutes, or email hello@ashbi.ca.';
    return (body && body.error) || 'Something went wrong. Try again.';
  }

  // Ask the server to email a sign-in link. Resolves to {ok, message}.
  function requestLink(email) {
    return fetch('/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email }),
    }).then(function (response) {
      return readJson(response).then(function (body) {
        if (response.ok && body.token) {
          // Local development only (CREATIVE_EXPOSE_MAGIC_LINK_TOKEN=1):
          // no email is sent, so open the link straight away.
          window.location.href = '/login#token=' + encodeURIComponent(body.token);
          return { ok: true, dev: true };
        }
        if (response.ok) return { ok: true };
        return { ok: false, message: requestErrorMessage(response.status, body) };
      });
    }, function () {
      return { ok: false, message: 'We couldn’t reach Photogen. Check your connection and try again.' };
    });
  }

  function linkRequestForm(o) {
    var lastEmail = '';

    function showError(message) {
      o.error.textContent = message || '';
      if (message) o.email.setAttribute('aria-invalid', 'true');
      else o.email.removeAttribute('aria-invalid');
    }

    o.form.addEventListener('submit', function (event) {
      event.preventDefault();
      var email = (o.email.value || '').trim().toLowerCase();
      if (!looksLikeEmail(email)) {
        showError('Enter a valid email address, like you@brand.com.');
        o.email.focus();
        return;
      }
      showError('');
      o.button.disabled = true;
      o.button.textContent = 'Sending…';
      requestLink(email).then(function (result) {
        o.button.disabled = false;
        o.button.textContent = o.idleLabel;
        if (!result.ok) {
          showError(result.message);
          return;
        }
        if (result.dev) return;
        lastEmail = email;
        o.sentEmail.textContent = email;
        o.resendStatus.textContent = '';
        o.request.hidden = true;
        o.sent.hidden = false;
        o.sent.focus();
      });
    });

    o.resend.addEventListener('click', function () {
      if (!lastEmail) return;
      o.resend.disabled = true;
      o.resendStatus.textContent = 'Sending…';
      requestLink(lastEmail).then(function (result) {
        o.resendStatus.textContent = result.ok
          ? 'Sent another link to ' + lastEmail + '. Use the newest one.'
          : result.message;
        // Short pause so a double click doesn't send two emails.
        window.setTimeout(function () { o.resend.disabled = false; }, 30000);
      });
    });

    o.change.addEventListener('click', function () {
      o.sent.hidden = true;
      o.request.hidden = false;
      o.email.focus();
      o.email.select();
    });
  }

  // Redeem a magic-link token. Resolves to {ok, message}.
  function signIn(token) {
    return fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token }),
    }).then(function (response) {
      return readJson(response).then(function (body) {
        if (response.ok && body.session_token) {
          try { localStorage.setItem(SESSION_KEY, body.session_token); } catch (e) { /* ignore */ }
          return { ok: true, credits: body.credits_remaining };
        }
        return { ok: false, message: 'That sign-in link has expired or was already used. Enter your email and we’ll send a new one.' };
      });
    }, function () {
      return { ok: false, message: 'We couldn’t reach Photogen. Check your connection and try again.' };
    });
  }

  window.PhotogenAuth = {
    rememberReturnPath: rememberReturnPath,
    takeReturnPath: takeReturnPath,
    linkRequestForm: linkRequestForm,
    signIn: signIn,
  };
})();
