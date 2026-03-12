import { useState, useRef, useEffect } from 'react';
import { Image as ImageIcon, Sparkles, Upload, Download, RefreshCw, Layers, ArrowUp, ArrowDown, X, Settings } from 'lucide-react';
import { loadImage, processImage } from './lib/imageUtils';
import { createGif } from './lib/gifUtils';

function App() {
  // Use array of objects: { id, file, previewUrl, subtitle }
  const [images, setImages] = useState([]);
  const [ratio, setRatio] = useState('16:9'); // 1:1, 16:9, 9:16
  const [watermarkImg, setWatermarkImg] = useState(null);
  const [watermarkText, setWatermarkText] = useState('');
  const [speed, setSpeed] = useState(500);

  // Watermark Text Style State
  const [wmFontFamily, setWmFontFamily] = useState('Malgun Gothic');
  const [wmFontSizeScale, setWmFontSizeScale] = useState(100);
  const [wmFontColor, setWmFontColor] = useState('#ffffff');

  // Removed global style states as they are now per-image

  // Generation State
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultGifUrl, setResultGifUrl] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef(null);
  const wmInputRef = useRef(null);

  // Cleanup object URLs when components unmounts or images change
  useEffect(() => {
    return () => {
      images.forEach(img => URL.revokeObjectURL(img.previewUrl));
    };
  }, [images]);

  const handleImageSelect = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      const newImages = newFiles.map(file => ({
        id: Math.random().toString(36).substr(2, 9),
        file,
        previewUrl: URL.createObjectURL(file),
        fontFamily: 'Malgun Gothic',
        fontSizeScale: 100,
        bgColor: '#173185',
        lines: [{ text: '', color: '#ffffff' }] // Default 1st line to white
      }));
      setImages(prev => [...prev, ...newImages]);
    }
  };

  const handleWmSelect = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setWatermarkImg(e.target.files[0]);
    }
  };

  const moveImage = (index, direction) => {
    const newImages = [...images];
    if (direction === 'up' && index > 0) {
      [newImages[index - 1], newImages[index]] = [newImages[index], newImages[index - 1]];
    } else if (direction === 'down' && index < newImages.length - 1) {
      [newImages[index + 1], newImages[index]] = [newImages[index], newImages[index + 1]];
    }
    setImages(newImages);
  };

  const removeImage = (index) => {
    const imgToRemove = images[index];
    URL.revokeObjectURL(imgToRemove.previewUrl);
    setImages(images.filter((_, i) => i !== index));
  };

  const updateItemProperty = (index, key, value) => {
    const newImages = [...images];
    newImages[index][key] = value;
    setImages(newImages);
  };

  const addLine = (index) => {
    const newImages = [...images];
    newImages[index].lines.push({ text: '', color: '#ffffff' }); // New lines default to white
    setImages(newImages);
  };

  const updateLine = (imgIndex, lineIndex, key, value) => {
    const newImages = [...images];
    newImages[imgIndex].lines[lineIndex][key] = value;
    setImages(newImages);
  };

  const removeLine = (imgIndex, lineIndex) => {
    const newImages = [...images];
    newImages[imgIndex].lines.splice(lineIndex, 1);
    setImages(newImages);
  };

  const getTargetSize = (r) => {
    if (r === '1:1') return [600, 600];
    if (r === '16:9') return [800, 450];
    return [450, 800]; // 9:16
  };

  const generateGif = async () => {
    if (images.length < 2) {
      setErrorMsg('사진이 최소 2장 이상 필요해요. 😅');
      setTimeout(() => setErrorMsg(''), 3000);
      return;
    }

    setIsGenerating(true);
    setResultGifUrl(null);

    try {
      const targetSize = getTargetSize(ratio);
      
      // Load watermark image if any
      let loadedWmImg = null;
      if (watermarkImg) {
        loadedWmImg = await loadImage(watermarkImg);
      }

      const framesData = [];

      // Process each image explicitly
      for (const item of images) {
        const img = await loadImage(item.file);
        
        // Pass individual options per frame
        const options = {
          targetSize,
          lines: item.lines,
          fontFamily: item.fontFamily,
          fontSizeScale: item.fontSizeScale,
          bgColor: item.bgColor,
          watermarkImg: loadedWmImg,
          watermarkText,
          wmFontFamily,
          wmFontSizeScale,
          wmFontColor
        };

        const imgData = processImage(img, options);
        framesData.push(imgData);
        // Small delay to allow UI to update if browser locks
        await new Promise(r => setTimeout(r, 10));
      }

      // Generate GIF Blob
      const gifBlob = await createGif(framesData, speed);
      const url = URL.createObjectURL(gifBlob);
      setResultGifUrl(url);

    } catch (err) {
      console.error(err);
      setErrorMsg('에러가 발생했어요: ' + err.message);
      setTimeout(() => setErrorMsg(''), 5000);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="app-container">
      <div className="header">
        <h1><Sparkles size={28} /> 나만의 따뜻한 GIF 만들기</h1>
        <p>사진을 모아 나만의 움짤을 만드세요! ✨</p>
      </div>

      {errorMsg && (
        <div style={{ background: '#ffeaa7', color: '#d63031', padding: '12px', borderRadius: '12px', marginBottom: '20px', fontWeight: 'bold', textAlign: 'center' }}>
          {errorMsg}
        </div>
      )}

      {/* 1. Ratio Selection */}
      <div className="section">
        <h2 className="section-title"><Layers size={20} /> 1. 원하는 GIF 비율</h2>
        <div className="radio-group">
          <input type="radio" id="r-1" name="ratio" className="radio-input" checked={ratio === '1:1'} onChange={() => setRatio('1:1')} />
          <label htmlFor="r-1" className="radio-label">1:1 (인스타)</label>
          
          <input type="radio" id="r-2" name="ratio" className="radio-input" checked={ratio === '16:9'} onChange={() => setRatio('16:9')} />
          <label htmlFor="r-2" className="radio-label">16:9 (가로형)</label>
          
          <input type="radio" id="r-3" name="ratio" className="radio-input" checked={ratio === '9:16'} onChange={() => setRatio('9:16')} />
          <label htmlFor="r-3" className="radio-label">9:16 (세로형)</label>
        </div>
      </div>

      {/* 2. Photo Selection & Subtitles */}
      <div className="section">
        <h2 className="section-title"><ImageIcon size={20} /> 2. 프레임 순서 및 자막 설정</h2>
        <input type="file" ref={fileInputRef} onChange={handleImageSelect} accept="image/jpeg, image/png, image/webp" multiple hidden />
        <button className="file-upload-btn" onClick={() => fileInputRef.current?.click()} style={{marginBottom: '10px'}}>
          <Upload size={20} /> 사진 추가하기 (여러 장 가능)
        </button>
        <p className="file-info" style={{marginBottom: '5px'}}>선택된 사진: {images.length}장</p>
        
        <div className="image-list">
          {images.map((item, index) => (
            <div key={item.id} className="image-item">
              <img src={item.previewUrl} alt={`frame-${index}`} className="item-thumb" />
              <div className="item-content" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px' }}>
                {/* Per-Image Styles */}
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <select 
                    className="input-text" 
                    style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem', marginTop: 0 }}
                    value={item.fontFamily}
                    onChange={(e) => updateItemProperty(index, 'fontFamily', e.target.value)}
                  >
                    <option value="Pretendard">Pretendard</option>
                    <option value="Malgun Gothic">맑은 고딕</option>
                    <option value="Gowun Batang">명조</option>
                    <option value="Jua">주아체</option>
                    <option value="Nanum Pen Script">손글씨</option>
                  </select>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                    <span style={{fontWeight: 'bold'}}>크기</span>
                    <input 
                      type="range" className="slider" 
                      min="50" max="200" step="10" 
                      style={{ width: '60px', marginTop: 0 }}
                      value={item.fontSizeScale}
                      onChange={(e) => updateItemProperty(index, 'fontSizeScale', Number(e.target.value))}
                    />
                    <span>{item.fontSizeScale}%</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                    <span style={{fontWeight: 'bold'}}>배경색/로고색</span>
                    <input 
                      type="color" 
                      value={item.bgColor}
                      onChange={(e) => updateItemProperty(index, 'bgColor', e.target.value)}
                      style={{ width: '24px', height: '24px', padding: 0, border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                    />
                  </div>
                </div>
                
                {/* Lines Array */}
                {item.lines.map((line, lIndex) => (
                  <div key={lIndex} style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                    <input 
                      title="자막 색상"
                      type="color" 
                      value={line.color}
                      onChange={(e) => updateLine(index, lIndex, 'color', e.target.value)}
                      style={{ width: '28px', height: '28px', padding: 0, border: 'none', borderRadius: '4px', cursor: 'pointer', flexShrink: 0 }}
                    />
                    <input 
                      type="text" 
                      className="input-text" 
                      style={{ margin: 0, padding: '6px 10px', fontSize: '0.9rem', flex: 1 }}
                      value={line.text}
                      onChange={(e) => updateLine(index, lIndex, 'text', e.target.value)}
                      placeholder="자막 입력 (엔터 대신 추가 번튼 사용)"
                    />
                    <button 
                      className="btn-ctrl remove" 
                      onClick={() => removeLine(index, lIndex)}
                      style={{ padding: '4px' }}
                      title="삭제"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                
                <button 
                  className="file-upload-btn secondary"
                  style={{ fontSize: '0.8rem', padding: '6px 10px', width: 'fit-content' }}
                  onClick={() => addLine(index)}
                >
                  + 줄 추가하기
                </button>
              </div>
              <div className="item-controls">
                <button className="btn-ctrl" onClick={() => moveImage(index, 'up')} disabled={index === 0}>
                  <ArrowUp size={16} />
                </button>
                <button className="btn-ctrl" onClick={() => moveImage(index, 'down')} disabled={index === images.length - 1}>
                  <ArrowDown size={16} />
                </button>
                <button className="btn-ctrl remove" onClick={() => removeImage(index)}>
                  <X size={16} />
                </button>
              </div>
            </div>
          ))}
          {images.length === 0 && (
            <div style={{textAlign:'center', color:'var(--text-muted)', fontSize:'0.9rem', padding:'20px 0'}}>
              사진을 추가해주세요.
            </div>
          )}
        </div>
      </div>

      {/* 3. Watermark */}
      <div className="section">
        <h2 className="section-title"><ImageIcon size={20} /> 3. 추가 로고 / 워터마크 설정</h2>
        <div style={{display: 'flex', gap: '10px'}}>
          <input type="file" ref={wmInputRef} onChange={handleWmSelect} accept="image/png, image/jpeg" hidden />
          <button className="file-upload-btn secondary" style={{flex: 1}} onClick={() => wmInputRef.current?.click()}>
            <Upload size={20} /> 이미지 로고 선택 (PNG 권장)
          </button>
          {watermarkImg && (
            <button className="btn-ctrl remove" onClick={() => setWatermarkImg(null)} style={{width: 'auto', padding: '0 15px', borderRadius: '8px'}}>
              <X size={16} style={{marginRight: '5px'}}/> 로고 취소
            </button>
          )}
        </div>
        <p className="file-info" style={{marginBottom: '15px'}}>
          선택된 로고: {watermarkImg ? watermarkImg.name : '없음 (아래 텍스트 사용)'}
        </p>
        
        {!watermarkImg && (
          <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
            <input 
              type="text" 
              className="input-text" 
              value={watermarkText} 
              onChange={(e) => setWatermarkText(e.target.value)} 
              disabled={!!watermarkImg}
              placeholder="텍스트 워터마크 여백에 입력 (입력 시 우측 상단 표시)"
            />
            {watermarkText.trim() !== '' && (
              <div style={{display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', background: 'rgba(255,255,255,0.5)', padding: '10px', borderRadius: '8px'}}>
                 <select 
                  className="input-text" 
                  style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem', marginTop: 0 }}
                  value={wmFontFamily}
                  onChange={(e) => setWmFontFamily(e.target.value)}
                >
                  <option value="Pretendard">Pretendard</option>
                  <option value="Malgun Gothic">맑은 고딕</option>
                  <option value="Gowun Batang">명조</option>
                  <option value="Jua">주아체</option>
                  <option value="Nanum Pen Script">손글씨</option>
                </select>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                  <span style={{fontWeight: 'bold'}}>크기</span>
                  <input 
                    type="range" className="slider" 
                    min="50" max="200" step="10" 
                    style={{ width: '60px', marginTop: 0 }}
                    value={wmFontSizeScale}
                    onChange={(e) => setWmFontSizeScale(Number(e.target.value))}
                  />
                  <span>{wmFontSizeScale}%</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                  <span style={{fontWeight: 'bold'}}>색상</span>
                  <input 
                    type="color" 
                    value={wmFontColor}
                    onChange={(e) => setWmFontColor(e.target.value)}
                    style={{ width: '24px', height: '24px', padding: 0, border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Speed */}
      <div className="section">
        <h2 className="section-title"><RefreshCw size={20} /> 4. 프레임 속도 (작을수록 빠름)</h2>
        <div className="slider-container">
          <input 
            type="range" 
            className="slider" 
            min="100" max="2000" step="50"
            value={speed} 
            onChange={(e) => setSpeed(Number(e.target.value))} 
          />
          <span className="slider-val">{speed}ms</span>
        </div>
      </div>

      <button className="btn-generate" onClick={generateGif} disabled={isGenerating}>
        {isGenerating ? 'GIF 굽는 중... ⏳' : '🎁 완벽한 GIF 만들기'}
      </button>

      {/* Result Modal Overlay */}
      {(isGenerating || resultGifUrl) && (
        <div className="overlay">
          <div className="modal">
            {isGenerating ? (
              <>
                <div className="loader"></div>
                <h2>명작을 모으고 있어요...</h2>
                <p style={{marginTop: '10px', color: '#636e72'}}>사진이 많거나 크면 몇 초 걸릴 수 있어요!</p>
              </>
            ) : (
              <>
                <h2>🎉 완성되었어요!</h2>
                <img src={resultGifUrl} alt="Generated GIF" className="result-img" />
                <div style={{marginTop: '15px'}}>
                  <a href={resultGifUrl} download="my_awesome_gif.gif" className="btn-download">
                    <Download size={20} /> 저장하기
                  </a>
                  <button className="btn-close" onClick={() => setResultGifUrl(null)}>
                    닫기
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

export default App;
