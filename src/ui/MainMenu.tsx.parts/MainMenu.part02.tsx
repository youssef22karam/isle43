                      onClick={() => setPreset("full")}
                      aria-pressed={preset === "full"}
                      className={`px-2.5 py-1 transition-colors ${
                        preset === "full" ? "bg-[#2e7fb8] text-white" : "text-white/65 hover:bg-white/10"
                      }`}
                    >
                      Full
                    </button>
                    <button
                      onClick={() => setPreset("turbo")}
                      aria-pressed={preset === "turbo"}
                      className={`px-2.5 py-1 transition-colors ${
                        preset === "turbo" ? "bg-[#2e7fb8] text-white" : "text-white/65 hover:bg-white/10"
                      }`}
                    >
                      Turbo
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-white/45">
                <span>
                  {preset === "full"
                    ? "Native textures + full 3D mesh & 3 LODs (WebP + deflate)"
                    : "Faster 1024px skin cap + smaller file, full 3D mesh & LODs"}
                </span>
                {summary.ready && (
                  <button
                    onClick={() => void handleClear()}
                    onBlur={() => setConfirmClear(false)}
                    className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                      confirmClear
                        ? "bg-[#dc2626]/80 text-white"
                        : "text-white/50 hover:bg-white/10 hover:text-[#fca5a5]"
                    }`}
                  >
                    {confirmClear ? "Tap to delete" : "Clear"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
