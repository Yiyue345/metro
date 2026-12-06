"""Check the checked-in Nanning tracing scripts for historical rebuild commands."""
from pathlib import Path

scripts = Path(__file__).resolve().parent
required = ('extract-route-paths.py', 'route_curves.py', 'bend_centering.py')
missing = [name for name in required if not (scripts / name).is_file()]
if missing:
    raise SystemExit(f'Restore the checked-in Nanning tracing scripts: {", ".join(missing)}')

print('Nanning tracing scripts are ready. Run extract-route-paths.py to rebuild.')
