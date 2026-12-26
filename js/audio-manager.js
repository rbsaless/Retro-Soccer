(function () {
    const DEFAULT_TRACKS = {
        MENU: 'musicas/menu.mp3',
        WORLD_CUP: 'musicas/copa-do-mundo.mp3',
        BRASILEIRAO: 'musicas/campeonato-brasileiro.mp3',
        MATCH: 'musicas/crowd-match.mp3'
    };

    function createSilentAudio() {
        return {
            loop: false,
            volume: 0,
            currentTime: 0,
            paused: true,
            preload: 'auto',
            play() { return Promise.resolve(); },
            pause() {},
            load() {},
            addEventListener() {},
            removeEventListener() {}
        };
    }

    class AudioManager {
        constructor(trackMap = DEFAULT_TRACKS) {
            this.trackMap = { ...DEFAULT_TRACKS, ...trackMap };
            this.audioByTrack = {};
            this.currentTrack = null;
            this.currentAudio = null;
            this.menuPlaylist = ['MENU'];
            this.menuIndex = 0;
            this.muted = false;
            this.volumeScale = 1;
            this.baseVolumes = {};

            Object.entries(this.trackMap).forEach(([name, path]) => {
                const audio = new Audio(path);
                const isMenuTrack = this.menuPlaylist.includes(name);
                audio.loop = !isMenuTrack;
                this.baseVolumes[name] = name === 'MATCH' ? 0.42 : 0.32;
                audio.volume = this.baseVolumes[name];
                audio.preload = 'auto';
                audio.addEventListener('ended', () => {
                    if (this.currentTrack === name && isMenuTrack) {
                        this.nextMenuTrack();
                    }
                });
                this.audioByTrack[name] = audio;
            });
        }

        applyVolume() {
            Object.entries(this.audioByTrack).forEach(([name, audio]) => {
                audio.muted = this.muted;
                audio.volume = (this.baseVolumes[name] || 0.32) * this.volumeScale;
            });
        }

        setMuted(muted) {
            this.muted = !!muted;
            this.applyVolume();
            if (this.muted && this.currentAudio) this.currentAudio.pause();
            else if (!this.muted && this.currentTrack) this.ensureStarted(this.currentTrack);
        }

        setVolumeScale(scale) {
            this.volumeScale = Math.max(0, Math.min(1, scale));
            this.applyVolume();
        }

        getAudio(trackName) {
            return this.audioByTrack[trackName] || createSilentAudio();
        }

        ensureStarted(trackName) {
            const audio = this.getAudio(trackName);
            if (!audio || !audio.play) return;
            audio.play().catch(() => {});
        }

        setMenuPlaylist(tracks) {
            if (!Array.isArray(tracks) || tracks.length === 0) return;
            this.menuPlaylist = tracks.filter(Boolean);
            this.menuIndex = Math.max(0, this.menuPlaylist.indexOf(this.currentTrack));
        }

        nextMenuTrack() {
            if (!this.menuPlaylist.length) return;
            const currentIndex = this.menuPlaylist.indexOf(this.currentTrack);
            const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % this.menuPlaylist.length : 0;
            this.menuIndex = nextIndex;
            this.play(this.menuPlaylist[nextIndex]);
        }

        previousMenuTrack() {
            if (!this.menuPlaylist.length) return;
            const currentIndex = this.menuPlaylist.indexOf(this.currentTrack);
            const previousIndex = currentIndex >= 0 ? (currentIndex - 1 + this.menuPlaylist.length) % this.menuPlaylist.length : 0;
            this.menuIndex = previousIndex;
            this.play(this.menuPlaylist[previousIndex]);
        }

        play(trackName) {
            const audio = this.getAudio(trackName);
            if (!audio || typeof audio.play !== 'function') return;

            if (this.currentTrack === trackName && this.currentAudio === audio && !this.currentAudio.paused) {
                return;
            }

            if (this.currentAudio && this.currentAudio !== audio && !this.currentAudio.paused) {
                this.currentAudio.pause();
                this.currentAudio.currentTime = 0;
            }

            this.currentTrack = trackName;
            this.currentAudio = audio;
            if (audio.currentTime > 0 && !audio.paused) {
                audio.currentTime = 0;
            }
            audio.play().catch(() => {});
            if (this.menuPlaylist.includes(trackName)) {
                this.menuIndex = this.menuPlaylist.indexOf(trackName);
            }
        }

        playMenu() {
            if (!this.menuPlaylist.length) {
                this.play('MENU');
                return;
            }
            const index = this.menuPlaylist.indexOf(this.currentTrack) >= 0 ? this.menuPlaylist.indexOf(this.currentTrack) : 0;
            this.menuIndex = index;
            this.play(this.menuPlaylist[index]);
        }

        playWorldCup() {
            this.play('WORLD_CUP');
        }

        playBrasileirao() {
            this.play('BRASILEIRAO');
        }

        playMatch() {
            this.play('MATCH');
        }

        stop() {
            if (this.currentAudio) {
                this.currentAudio.pause();
                this.currentAudio.currentTime = 0;
            }
            this.currentTrack = null;
            this.currentAudio = null;
            this.menuIndex = 0;
            this.muted = false;
            this.volumeScale = 1;
            this.baseVolumes = {};
        }
    }

    window.AudioManager = AudioManager;
})();
