(() => {
  const stages = {
    idle: '차량 없음',
    detect: '정차 의심',
    warning: '이동 안내',
    departed: '차량 이탈',
    persistent: '장기 체류',
    occluded: '관측 불가',
    accident: '사고 관련 관찰 중지',
    construction: '공사 관련 관찰 중지',
    enforced: '현장 확인 요청',
  };
  const element = id => document.getElementById(id);
  const photo = element('sceneImg');
  const video = element('sceneVideo');
  const frame = element('camera-wrap');
  const box = element('vehicle-detection');
  const mode = element('media-mode');
  const stagePicker = element('media-stage');
  const clipInput = element('media-clip');
  const clips = new Map();
  const rangeInputs = new Map();
  let take;
  let stage = current;
  let active;

  for (const [key, label] of Object.entries(stages)) {
    stagePicker.add(new Option(label, key));
    const fields = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = label;
    fields.append(legend);
    const inputs = ['시작(초)', '끝(초)'].map((caption, i) => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.step = '0.1';
      input.placeholder = i ? '선택' : '필수';
      label.append(caption, input);
      fields.append(label);
      input.addEventListener('change', () => {
        if (stage === key) showStage();
      });
      return input;
    });
    rangeInputs.set(key, inputs);
    element('media-ranges').append(fields);
  }
  stagePicker.value = stage;

  function showPhoto(message = '') {
    active = undefined;
    video.pause();
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
    video.hidden = true;
    photo.hidden = false;
    box.hidden = !vehicleDetected();
    frame.classList.remove('media-video');
    element('media-message').textContent = message;
  }

  function startRange() {
    if (!active || video.readyState < 1) return;
    if (active.start >= video.duration || (active.end != null && active.end > video.duration)) {
      showPhoto('영상 길이에 맞는 시작·끝 시간을 입력하세요.');
      return;
    }
    video.currentTime = active.start;
  }

  function showStage() {
    if (mode.value === 'photo') return showPhoto();
    let selection;
    if (mode.value === 'clips') {
      const clip = clips.get(stage);
      if (clip) selection = { ...clip, start: 0, end: null };
    } else if (take && rangeInputs.has(stage)) {
      const [startInput, endInput] = rangeInputs.get(stage);
      const start = startInput.valueAsNumber;
      const end = endInput.value === '' ? null : endInput.valueAsNumber;
      if (Number.isFinite(start) && start >= 0 && (end == null || end > start)) {
        selection = { ...take, start, end };
      }
    }
    if (!selection) return showPhoto('이 단계에 연결된 영상이 없어 관측 사진을 표시합니다.');
    video.pause();
    active = selection;
    photo.hidden = true;
    box.hidden = true;
    video.hidden = false;
    frame.classList.add('media-video');
    element('media-message').textContent = stages[stage] + ' · ' + selection.name;
    if (video.getAttribute('src') === selection.url) startRange();
    else video.src = selection.url;
  }

  video.addEventListener('loadedmetadata', startRange);
  video.addEventListener('error', () => {
    if (active) showPhoto('영상을 재생할 수 없어 관측 사진을 표시합니다.');
  });
  video.addEventListener('timeupdate', () => {
    if (active?.end != null && video.currentTime >= active.end) {
      video.pause();
      if (video.currentTime > active.end) video.currentTime = active.end;
    }
  });
  video.addEventListener('play', () => {
    if (active && (video.currentTime < active.start ||
      (active.end != null && video.currentTime >= active.end))) startRange();
  });
  video.addEventListener('seeking', () => {
    if (!active || video.readyState < 1) return;
    if (video.currentTime < active.start) video.currentTime = active.start;
    if (active.end != null && video.currentTime > active.end) video.currentTime = active.end;
  });
  mode.addEventListener('change', () => {
    element('media-clip-fields').hidden = mode.value !== 'clips';
    element('media-take-fields').hidden = mode.value !== 'take';
    showStage();
  });
  stagePicker.addEventListener('change', () => { clipInput.value = ''; });
  clipInput.addEventListener('change', () => {
    const file = clipInput.files[0];
    if (!file) return;
    const key = stagePicker.value;
    const previous = clips.get(key);
    clips.set(key, { name: file.name, url: URL.createObjectURL(file) });
    if (stage === key) showStage();
    if (previous) URL.revokeObjectURL(previous.url);
  });
  element('media-take').addEventListener('change', event => {
    const file = event.target.files[0];
    if (!file) return;
    const previous = take;
    take = { name: file.name, url: URL.createObjectURL(file) };
    showStage();
    if (previous) URL.revokeObjectURL(previous.url);
  });
  document.addEventListener('parking:stage', event => {
    if (stage === event.detail && active) {
      box.hidden = true;
      return;
    }
    stage = event.detail;
    stagePicker.value = stage;
    clipInput.value = '';
    showStage();
  });
  document.addEventListener('parking:view', event => {
    if (event.detail !== 'site') video.pause();
  });
})();
