(() => {
  for(const id of ['fAmount','fPaymentMethod']){
    document.getElementById(id).addEventListener('input',event=>event.target.removeAttribute('aria-invalid'));
  }
  document.getElementById('voiceExpenseBtn').onclick = () => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
    const iosStandalone = ios && (navigator.standalone || matchMedia('(display-mode: standalone)').matches);
    const dialog = document.createElement('dialog');
    dialog.className = 'envelope-dialog voice-expense-sheet';
    dialog.setAttribute('aria-labelledby', 'voiceExpenseTitle');
    dialog.innerHTML = `<form>
      <h2 id="voiceExpenseTitle" tabindex="-1">Nhập bằng giọng nói</h2>
      <div class="voice-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <p class="voice-status" role="status"></p>
      <label>Nội dung khoản chi<textarea rows="2" placeholder="Ví dụ đổ xăng 1tr thẻ tín dụng"></textarea></label>
      <footer><button class="btn" type="button" data-cancel>Hủy</button>
        <button class="btn" type="button" data-retry hidden>Thử mic web</button>
        <button class="btn btn-primary" type="submit">Xong</button></footer>
    </form>`;
    const form = dialog.querySelector('form');
    const transcript = dialog.querySelector('textarea');
    const status = dialog.querySelector('.voice-status');
    const done = form.querySelector('[type=submit]');
    const retry = form.querySelector('[data-retry]');
    let voiceDate = todayISO();
    let recognition = null;
    let stopTimer;
    const isOpen = () => dialog.open && !dialog.classList.contains('sheet-closing');
    const keyboardHint = 'Bạn có thể bấm mic trên bàn phím hoặc nhập nội dung.';
    const finish = () => {
      if(!isOpen()) return;
      const value = transcript.value.trim();
      if(!value){
        status.textContent = 'Chưa có nội dung. '+keyboardHint;
        transcript.focus();
        return;
      }
      dialog.close();
      prefillExpenseFromNaturalText(value,{voiceDate});
    };
    const release = session => {
      clearTimeout(stopTimer);
      recognition = null;
      transcript.readOnly = false;
      done.disabled = false;
      dialog.classList.remove('listening');
      session.onstart = session.onresult = session.onerror = session.onend = null;
    };
    function start(){
      if(!Recognition || recognition || !isOpen()) return;
      let session, receivedText = false;
      try{
        session = new Recognition();
        recognition = session;
        session.lang = 'vi-VN';
        session.interimResults = true;
        session.continuous = false;
        transcript.readOnly = true;
        retry.hidden = true;
        status.textContent = 'Đang mở mic…';
        session.onstart = () => {
          if(!isOpen()) return;
          voiceDate = todayISO();
          status.textContent = 'Đang nghe…';
          dialog.classList.add('listening');
        };
        session.onresult = event => {
          if(!isOpen()) return;
          const text = Array.from(event.results,result=>result[0]?.transcript||'').join(' ').trim();
          if(text){
            receivedText = true;
            transcript.value = text;
          }
        };
        session.onerror = event => {
          release(session);
          if(!isOpen()) return;
          const messages = {
            'not-allowed':'Trình duyệt chưa cho phép dùng mic.',
            'service-not-allowed':'Trình duyệt chưa cho phép dịch vụ nhận giọng nói.',
            'audio-capture':'Trình duyệt không mở được mic.',
            'network':'Dịch vụ nhận giọng nói gặp lỗi kết nối.'
          };
          const message = messages[event.error] || 'Chưa nhận rõ giọng nói.';
          status.textContent = transcript.value.trim() ? message+' Bạn có thể sửa nội dung đã nhận rồi bấm Xong.' : message+' '+keyboardHint;
          retry.hidden = false;
        };
        session.onend = () => {
          release(session);
          if(!isOpen()) return;
          if(receivedText && transcript.value.trim()) finish();
          else{
            status.textContent = 'Phiên nghe đã kết thúc mà chưa nhận được lời nói. '+keyboardHint;
            retry.hidden = false;
          }
        };
        session.start();
      }catch{
        if(session) release(session);
        status.textContent = 'Chưa bật được mic web. '+keyboardHint;
        retry.hidden = false;
      }
    }
    retry.onclick = start;
    form.querySelector('[data-cancel]').onclick = bindNativeSheetDismiss(dialog);
    form.onsubmit = event => {
      event.preventDefault();
      if(done.disabled) return;
      if(!recognition){finish();return;}
      const session = recognition;
      done.disabled = true;
      status.textContent = 'Đang nhận nội dung…';
      const stop = () => {
        release(session);
        try{session.abort();}catch{}
        finish();
        retry.hidden = !Recognition;
      };
      stopTimer = setTimeout(stop,2000);
      try{session.stop();}catch{stop();}
    };
    dialog.addEventListener('close', () => {
      const session = recognition;
      if(session){
        release(session);
        try{session.abort();}catch{}
      }
      dialog.remove();
    }, {once:true});
    if(iosStandalone || !Recognition) transcript.autofocus = true;
    else dialog.querySelector('h2').autofocus = true;
    document.body.append(dialog);
    dialog.showModal();
    if(iosStandalone || !Recognition){
      status.textContent = keyboardHint;
      retry.hidden = !Recognition;
      transcript.focus();
    }else start();
  };
})();
