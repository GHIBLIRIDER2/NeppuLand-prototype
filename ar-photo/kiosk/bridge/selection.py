"""Depth first: only a successfully read real frame counts as an available camera."""
def select_depth(factory):
    errors=[]
    for name in ('femto-bolt','realsense'):
        candidate=None
        try:
            candidate=factory(name)
            first=candidate.read()
            if first.simulated or len(first.depth)!=first.width*first.height*2:
                raise RuntimeError('Invalid or simulated frame in hardware selection')
            return candidate,first,errors
        except Exception as error:
            errors.append(f'{name}: {error}')
            if candidate:
                try:candidate.close()
                except Exception:pass
    return None,None,errors
