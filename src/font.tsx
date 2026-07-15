import React, {useEffect, useState} from 'react';
import {staticFile} from 'remotion';
import {loadPreparedVideo, toStaticAssetPath} from './loadInput';

const prepared = loadPreparedVideo();
const fontPath = prepared.assets.fonts?.handwriting;
const fontFamilyName = 'HanddrawnFallbackAware';

export const useHandwritingFont = () => {
  const [fontFamily, setFontFamily] = useState('"Comic Sans MS, Marker Felt, cursive');

  useEffect(() => {
    if (!fontPath || !prepared.assetStatus.fonts.handwriting) {
      return;
    }

    const staticPath = toStaticAssetPath(fontPath);
    if (!staticPath) {
      return;
    }

    const face = new FontFace(fontFamilyName, `url(${staticFile(staticPath)})`);
    face
      .load()
      .then((loadedFace) => {
        document.fonts.add(loadedFace);
        setFontFamily(`"${fontFamilyName}", "Comic Sans MS", "Marker Felt", cursive`);
      })
      .catch(() => {
        setFontFamily('"Comic Sans MS", "Marker Felt", cursive');
      });
  }, []);

  return fontFamily;
};
