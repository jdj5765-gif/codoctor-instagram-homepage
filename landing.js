(function () {
  'use strict';

  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('primary-nav');
  if (toggle && nav) {
    function setMenu(open) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.querySelector('.sr-only').textContent = open ? '메뉴 닫기' : '메뉴 열기';
      nav.classList.toggle('is-open', open);
    }
    toggle.addEventListener('click', function () {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        toggle.focus();
      }
    });
    document.addEventListener('click', function (event) {
      if (!event.target.closest('.site-header')) setMenu(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) setMenu(false);
    });
  }

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reducedMotion.matches) {
    document.documentElement.classList.add('motion-ready');
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.08 });
    items.forEach(function (item) { observer.observe(item); });
  }

  var continuityNumber = document.querySelector('.continuity-number');
  var countText = continuityNumber && continuityNumber.firstChild;
  if (countText && countText.nodeType === 3 && countText.nodeValue.trim() === '124' &&
      'IntersectionObserver' in window && !reducedMotion.matches) {
    var countFrame = 0;
    var countFinished = false;
    countText.nodeValue = '0';

    var countObserver = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting || countFinished) return;
      countObserver.disconnect();
      var startTime;
      function countUp(now) {
        if (startTime === undefined) startTime = now;
        var progress = Math.min((now - startTime) / 1400, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        countText.nodeValue = String(Math.floor(124 * eased));
        if (progress < 1 && !countFinished) countFrame = window.requestAnimationFrame(countUp);
        else {
          countText.nodeValue = '124';
          countFinished = true;
        }
      }
      countFrame = window.requestAnimationFrame(countUp);
    }, { threshold: 0.35 });
    countObserver.observe(continuityNumber);

    if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', function (event) {
      if (!event.matches || countFinished) return;
      countFinished = true;
      countObserver.disconnect();
      window.cancelAnimationFrame(countFrame);
      countText.nodeValue = '124';
    });
  }

  var hero = document.querySelector('.hero');
  var contact = document.getElementById('contact');
  var bottomNavLinks = document.querySelectorAll('.mobile-bottom-nav a');
  var stickyQueued = false;
  function updateSticky() {
    stickyQueued = false;
    var mobile = window.matchMedia('(max-width: 680px)').matches;
    var heroPassed = hero.getBoundingClientRect().bottom <= 80;
    var contactReached = contact.getBoundingClientRect().top <= window.innerHeight - 80;
    document.body.classList.toggle('show-mobile-contact', mobile && heroPassed && !contactReached);
    if (mobile && bottomNavLinks.length) {
      var activeLink = bottomNavLinks[0];
      bottomNavLinks.forEach(function (link) {
        var target = document.querySelector(link.getAttribute('href'));
        if (target && target.getBoundingClientRect().top <= 150) activeLink = link;
      });
      bottomNavLinks.forEach(function (link) {
        link.classList.toggle('is-active', link === activeLink);
        if (link === activeLink) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
  }
  function queueSticky() {
    if (stickyQueued) return;
    stickyQueued = true;
    window.requestAnimationFrame(updateSticky);
  }
  updateSticky();
  window.addEventListener('scroll', queueSticky, { passive: true });
  window.addEventListener('resize', queueSticky);

  var consultationForm = document.getElementById('consultation-form');
  if (consultationForm) {
    var clinicInput = document.getElementById('clinic-name');
    var directorInput = document.getElementById('director-name');
    var phoneInput = document.getElementById('contact-phone');
    var privacyConsent = document.getElementById('privacy-consent');
    var websiteField = document.getElementById('website-field');
    var submitButton = document.getElementById('apply-submit');
    submitButton.disabled = false;
    var submitLabel = submitButton.querySelector('.submit-label');
    var formStatus = document.getElementById('form-status');
    var publicAnonKey = 'sb_publishable_h8fXX5be1WRZdR2Og0wZDA_bIP1FfEG';
    var submitting = false;
    var completed = false;

    function resetStatus() {
      if (submitting || completed) return;
      formStatus.hidden = true;
      formStatus.className = 'form-status';
    }

    function setFieldsDisabled(disabled) {
      [clinicInput, directorInput, phoneInput, privacyConsent, websiteField, submitButton].forEach(function (field) {
        field.disabled = disabled;
      });
    }

    function showStatus(message, state) {
      formStatus.textContent = message;
      formStatus.className = 'form-status is-' + state;
      formStatus.hidden = false;
    }

    [clinicInput, directorInput, phoneInput].forEach(function (input) {
      input.addEventListener('input', function () {
        input.setCustomValidity('');
        resetStatus();
      });
    });
    privacyConsent.addEventListener('change', resetStatus);

    consultationForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (submitting || completed) return;
      var clinic = clinicInput.value.trim();
      var director = directorInput.value.trim();
      var phone = phoneInput.value.trim();
      var phoneDigits = phone.replace(/\D/g, '');

      if (!clinic) {
        clinicInput.setCustomValidity('치과 이름을 입력해 주세요.');
        clinicInput.reportValidity();
        return;
      }
      if (!director) {
        directorInput.setCustomValidity('원장님 성함을 입력해 주세요.');
        directorInput.reportValidity();
        return;
      }
      if (!/^[\d+()\-.\s]+$/.test(phone)) {
        phoneInput.setCustomValidity('연락처에는 숫자, +, (, ), -, . 및 공백만 입력해 주세요.');
        phoneInput.reportValidity();
        return;
      }
      if (phoneDigits.length < 9 || phoneDigits.length > 11) {
        phoneInput.setCustomValidity('연락처 숫자 9~11자리를 확인해 주세요.');
        phoneInput.reportValidity();
        return;
      }
      if (!privacyConsent.checked) {
        privacyConsent.reportValidity();
        return;
      }

      submitting = true;
      setFieldsDisabled(true);
      submitLabel.textContent = '접수 중...';
      showStatus('상담 신청을 접수하고 있습니다.', 'pending');
      var controller = new AbortController();
      var timeout = window.setTimeout(function () { controller.abort(); }, 15000);

      try {
        var response = await fetch('https://cnhzdbymqrwhwmmhiywi.supabase.co/functions/v1/consultation-submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': publicAnonKey },
          body: JSON.stringify({
            clinic_name: clinic,
            director_name: director,
            phone: phone,
            consent: true,
            hp: websiteField.value
          }),
          signal: controller.signal
        });
        var result = await response.json().catch(function () { return null; });
        if (!response.ok || !result || result.ok !== true) throw new Error('submission failed');

        completed = true;
        submitLabel.textContent = '신청 완료';
        showStatus('상담 신청이 접수되었습니다. 코닥터에서 확인 후 연락드리겠습니다.', 'success');
      } catch (error) {
        submitLabel.textContent = '상담 신청하기';
        showStatus('접수되지 않았습니다. 잠시 후 다시 시도해 주세요. 계속 안 되면 위의 전화 또는 이메일로 문의해 주세요.', 'error');
      } finally {
        window.clearTimeout(timeout);
        submitting = false;
        if (!completed) setFieldsDisabled(false);
      }
    });
  }
})();
