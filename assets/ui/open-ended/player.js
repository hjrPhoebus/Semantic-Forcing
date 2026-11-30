'use strict';


(() => {
  const config = window.SF_OPEN_ENDED;
  const clips = window.SF_FLEXIBLE;
  const host = document.querySelector('#open-ended-cases');
  if (!host || !config || !clips) return;

  class OpenEndedGroup extends VideoGroup {
    constructor(article, clip, index) {
      super(article, `Open-ended comparison ${index + 1}`, true, clip);
      this.eventStarts = clip.events.map(event => event.displayStart ?? event.start);
      this.controls.classList.add('open-ended-controls');
      this.controls.querySelector('.timeline-marks').remove();
      this.slider.max = clip.duration;
      this.prompt.lang = 'en';
      this.eventButtons.replaceChildren();
      clip.events.forEach((event, i) => {
        const jump = button(`Event ${i + 1}`, `Jump to Event ${i + 1}`, () => this.seek(this.eventStarts[i]));
        jump.style.left = `${this.eventStarts[i] / clip.duration * 100}%`;
        jump.hidden = i > 0;
        this.eventButtons.append(jump);
      });
      this.speed = 2;
      this.controls.querySelectorAll('.speed-buttons button').forEach((b, i) => {
        b.classList.toggle('active', i === 1);
        b.setAttribute('aria-pressed', String(i === 1));
      });
    }

    updateCard() {}
    update() {
      this.slider.value = this.time;
      this.clock.textContent = `${timeText(this.time)} / ${timeText(this.caseData.duration)}`;
      const index = eventIndex(this.time, this.eventStarts);
      [...this.eventButtons.children].forEach((b, i) => {
        b.hidden = this.time < this.eventStarts[i];
        b.classList.toggle('active', i === index);
        b.setAttribute('aria-pressed', String(i === index));
      });
      if (index !== this.lastEvent) {
        this.lastEvent = index;
        const event = this.caseData.events[index];
        this.prompt.replaceChildren(
          $('strong', '', `Event ${index + 1} · ${event.short_en}`),
          $('p', '', event.en)
        );
      }
    }
  }


  clips.forEach((clip, index) => {
    const article = $('article', 'comparison-case open-ended-case');
    article.dataset.case = clip.id;
    host.append(article);
    const group = new OpenEndedGroup(article, clip, index);
    const scroller = $('div', 'comparison-scroller');
    const row = $('div', 'comparison-grid');
    scroller.append(row);
    article.append(scroller);
    config.methods.forEach(method => {
      const source = method.key === 'ours' ? clip.src : config.sources[clip.id][method.key];
      const item = group.addCard(row, source, clip, method.label);
      item.video.poster = config.posters[clip.id][method.key];
      item.video.playbackRate = 2;
    });
    group.update();
  });
})();
