#!/usr/bin/env python3
"""
Generate thesis-quality charts from the APT benchmark CSV.

Produces:
  1. Figure 4.7a: APT distribution histogram (300 DPI, monochrome)
  2. Figure 4.7b: APT box plot by session (300 DPI, monochrome)
  3. Figure 4.8: APT time series showing consistency across 100 scans

Usage:
  cd scan-mark/backend
  source .venv/bin/activate
  python ../scripts/generate_charts.py ../scripts/benchmark_apt_*.csv
"""

import csv
import sys
import statistics
from pathlib import Path

import matplotlib
matplotlib.use("Agg")  # Non-interactive backend
import matplotlib.pyplot as plt
import matplotlib.ticker as ticker


def load_csv(path: Path) -> list[dict]:
    with open(path, "r") as f:
        return list(csv.DictReader(f))


def main():
    # Find the CSV
    script_dir = Path(__file__).resolve().parent
    if len(sys.argv) > 1:
        csv_path = Path(sys.argv[1])
    else:
        csvs = sorted(script_dir.glob("benchmark_apt_*.csv"))
        if not csvs:
            print("No benchmark CSV found. Run benchmark_apt.py first.")
            sys.exit(1)
        csv_path = csvs[-1]  # Latest

    print(f"Loading: {csv_path}")
    rows = load_csv(csv_path)

    # Extract APT values for successful scans
    apts = [float(r["apt_ms"]) for r in rows if r["http_status"] == "201"]
    if not apts:
        print("No successful scans found in CSV.")
        sys.exit(1)

    # Exclude first scan (cold start)
    apts_warm = apts[1:]
    print(f"Total scans: {len(apts)}, warm scans: {len(apts_warm)}")
    print(f"Mean: {statistics.mean(apts_warm):.1f} ms, Median: {statistics.median(apts_warm):.1f} ms")

    out_dir = script_dir.parent.parent  # titi_thesis/
    plt.rcParams.update({
        "font.family": "serif",
        "font.size": 11,
        "axes.linewidth": 0.8,
        "xtick.major.width": 0.6,
        "ytick.major.width": 0.6,
        "figure.facecolor": "white",
        "axes.facecolor": "white",
        "savefig.facecolor": "white",
        "savefig.dpi": 300,
    })

    # ---- Figure: Two-panel APT analysis ----------------------------------
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.5), gridspec_kw={"wspace": 0.35})

    # Panel (a): Histogram
    bins = range(800, 5000, 200)
    ax1.hist(apts_warm, bins=bins, color="#444444", edgecolor="#222222", linewidth=0.5)
    ax1.axvline(
        statistics.median(apts_warm), color="#000000", linestyle="--", linewidth=1.2,
        label=f"Median: {statistics.median(apts_warm):.0f} ms"
    )
    ax1.axvline(
        statistics.mean(apts_warm), color="#888888", linestyle="-.", linewidth=1.2,
        label=f"Mean: {statistics.mean(apts_warm):.0f} ms"
    )
    ax1.set_xlabel("Attendance Processing Time (ms)")
    ax1.set_ylabel("Frequency")
    ax1.set_title("(a) APT Distribution (n = 99)")
    ax1.legend(fontsize=9, frameon=True, edgecolor="#cccccc")
    ax1.xaxis.set_major_locator(ticker.MultipleLocator(500))

    # Panel (b): Per-session box plot
    # Split warm APTs into sessions (20 scans each, skip first scan from session 1)
    session_data = []
    labels = []
    idx = 0
    for s in range(5):
        start = s * 20
        end = (s + 1) * 20
        # For session 1, skip the first scan (cold start)
        if s == 0:
            session_apts = apts[1:end]
        else:
            session_apts = apts[start:end]
        session_data.append(session_apts)
        labels.append(f"S{s + 1}")

    bp = ax2.boxplot(
        session_data, tick_labels=labels, patch_artist=True,
        boxprops=dict(facecolor="#cccccc", edgecolor="#333333", linewidth=0.8),
        medianprops=dict(color="#000000", linewidth=1.5),
        whiskerprops=dict(color="#333333", linewidth=0.8),
        capprops=dict(color="#333333", linewidth=0.8),
        flierprops=dict(marker="o", markersize=4, markerfacecolor="#888888",
                        markeredgecolor="#333333", linewidth=0.5),
    )
    ax2.set_xlabel("Session")
    ax2.set_ylabel("Attendance Processing Time (ms)")
    ax2.set_title("(b) APT by Session (20 scans each)")
    ax2.yaxis.set_major_locator(ticker.MultipleLocator(500))

    # Add target line
    ax2.axhline(500, color="#999999", linestyle=":", linewidth=1, label="Target: 500 ms")
    ax2.legend(fontsize=9, loc="upper right", frameon=True, edgecolor="#cccccc")

    fig.suptitle("", fontsize=1)  # No suptitle; caption goes below in thesis
    plt.tight_layout()

    chart_path = out_dir / "figure_4_7_apt_analysis.png"
    fig.savefig(chart_path, dpi=300, bbox_inches="tight")
    print(f"\nSaved: {chart_path}")
    plt.close()

    # ---- Figure: APT time series -----------------------------------------
    fig2, ax3 = plt.subplots(figsize=(10, 3.5))

    scan_nums = list(range(1, len(apts) + 1))
    ax3.scatter(scan_nums, apts, s=12, color="#333333", edgecolors="#111111", linewidths=0.3, zorder=3)
    ax3.axhline(
        statistics.median(apts_warm), color="#000000", linestyle="--", linewidth=1,
        label=f"Median: {statistics.median(apts_warm):.0f} ms", zorder=2,
    )
    ax3.axhline(500, color="#999999", linestyle=":", linewidth=1, label="Target: 500 ms", zorder=2)

    # Highlight cold start region
    ax3.axvspan(0.5, 1.5, alpha=0.1, color="#000000", zorder=1)
    ax3.annotate("Cold start\nabsorbed", xy=(1, apts[0]), fontsize=8, ha="center",
                 xytext=(8, apts[0] + 400), arrowprops=dict(arrowstyle="->", lw=0.6))

    # Mark session boundaries
    for boundary in [20, 40, 60, 80]:
        ax3.axvline(boundary + 0.5, color="#cccccc", linestyle="-", linewidth=0.5, zorder=1)

    ax3.set_xlabel("Scan Number")
    ax3.set_ylabel("APT (ms)")
    ax3.set_title("")
    ax3.legend(fontsize=9, loc="upper right", frameon=True, edgecolor="#cccccc")
    ax3.set_xlim(0, len(apts) + 1)
    ax3.yaxis.set_major_locator(ticker.MultipleLocator(500))

    timeseries_path = out_dir / "figure_4_8_apt_timeseries.png"
    fig2.savefig(timeseries_path, dpi=300, bbox_inches="tight")
    print(f"Saved: {timeseries_path}")
    plt.close()

    print("\nDone. Insert these figures into the thesis document.")


if __name__ == "__main__":
    main()
