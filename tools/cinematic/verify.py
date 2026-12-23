import json, subprocess, sys
from pathlib import Path
p=Path(sys.argv[1]);fps=int(sys.argv[2]);n=int(sys.argv[3])
d=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(p)]))
v=next(s for s in d['streams'] if s['codec_type']=='video');a=next(s for s in d['streams'] if s['codec_type']=='audio')
assert (v['width'],v['height'],v['codec_name'],v['pix_fmt'])==(1080,1920,'h264','yuv420p')
assert v['r_frame_rate']==f'{fps}/1' and int(v['nb_frames'])==n,(v['nb_frames'],n)
assert a['codec_name']=='aac' and abs(float(a['duration'])-n/fps)<.16
subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(p),'-f','null','-'],check=True)
print('PASS: complete H.264/AAC decode, exact frame count, vertical dimensions, audio duration')
