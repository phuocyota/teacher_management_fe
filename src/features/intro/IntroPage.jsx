import { ChevronLeft, ChevronRight, Globe, Mail, MapPin, Pause, Phone, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PageHeader, Panel } from '../../components/ui';

const slides = ['slide10.png', 'slide9.png', 'slide11.png', 'slide8.jpg'];

export function IntroPage() {
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const move = (offset) => setSlide((index) => (index + offset + slides.length) % slides.length);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => move(1), 4000);
    return () => clearInterval(timer);
  }, [playing]);

  return <>
    <PageHeader title="Giới thiệu" />
    <section className="intro-banner" aria-label="Ảnh giới thiệu ICHI Skill">
      <img src={`/media/${slides[slide]}`} alt={`Ảnh giới thiệu ICHI Skill ${slide + 1}`} />
      <div className="slideshow-actions">
        <button type="button" aria-label="Ảnh trước" onClick={() => move(-1)}><ChevronLeft size={18} /></button>
        <span>{slide + 1} / {slides.length}</span>
        <button type="button" aria-label="Ảnh tiếp theo" onClick={() => move(1)}><ChevronRight size={18} /></button>
        <button type="button" aria-label={playing ? 'Tạm dừng trình chiếu' : 'Tiếp tục trình chiếu'}
          onClick={() => setPlaying(!playing)}>{playing ? <Pause size={17} /> : <Play size={17} />}</button>
      </div>
    </section>
    <Panel title="Công ty Cổ phần Giáo dục Khoa học Công nghệ ICHI Skill">
      <div className="company">
        <img src="/media/logo_ichi.png" alt="Logo ICHI Skill" />
        <address>
          <p><MapPin size={17} /> 231/1 Nguyễn Phúc Chu, Phường 15, Quận Tân Bình</p>
          <p><Phone size={17} /> <a href="tel:0707868600">0707 868 600</a> · <a href="tel:0789636979">0789 636 979</a></p>
          <p><Mail size={17} /> <a href="mailto:hcns@IchiSkillManager.edu.vn">hcns@IchiSkillManager.edu.vn</a></p>
          <p><Globe size={17} /> <a href="https://IchiSkillManager.edu.vn" target="_blank" rel="noreferrer">IchiSkillManager.edu.vn</a></p>
          <p>Hỗ trợ từ xa qua UltraViewer · © PB.BaoGa(TM)</p>
        </address>
        <img src="/media/hopdong.jpg" alt="Thông tin hợp đồng ICHI Skill" loading="lazy" />
      </div>
    </Panel>
  </>;
}
