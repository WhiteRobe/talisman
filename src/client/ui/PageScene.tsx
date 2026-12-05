import { uiArtIf } from '../ui-art';

/** 页面氛围底图（ui/scenes/<id>）：铺满窗口、压暗虚化、缓缓漂移，先铺缩略图再换大图；没画好就不显示 */
export function PageScene({ id }: { id: string }) {
  const big = uiArtIf('scenes', id), small = uiArtIf('scenes', id, true);
  if (!big) return null;
  return (
    <div class="page-scene" aria-hidden="true" key={id}>
      <i style={{ backgroundImage: `url("${big}"), url("${small}")` }} />
    </div>
  );
}
