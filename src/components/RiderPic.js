import React from 'react';
import { Image } from 'react-native';
import { driverPhoto } from '../lib/media';
import { riderKey } from '../lib/motoKey';
import { useRiderWebPhoto } from '../lib/riderWeb';
// A MotoGP rider's picture: the downloaded (or own) cut-out photo when there is one, otherwise the rider's Wikipedia picture, otherwise `fallback`.
export default function RiderPic({ name, style, fallback = null, webStyle, resizeMode = 'cover' }) {
  const local = driverPhoto(riderKey(name)); const web = useRiderWebPhoto(name, !local);
  if (local) return <Image source={local} resizeMode={resizeMode} resizeMethod="resize" fadeDuration={0} style={style} />;
  if (web) return <Image source={{ uri: web }} resizeMode="cover" fadeDuration={150} style={[style, webStyle]} />;
  return fallback;
}
