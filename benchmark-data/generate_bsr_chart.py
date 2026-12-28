#!/usr/bin/env python3
"""
Generate Figure 4.7: Camera BSR and ADT by distance and angle.

Usage:
  cd scan-mark/backend
  source .venv/bin/activate
  python ../scripts/generate_bsr_chart.py ../scripts/../scanmark_benchmark_2026-12-28.csv
"""

import csv
import sys
import statistics
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.ticker as ticker


def load_csv(path: Path) -> list[dict]:
    with open(path, "r") as f:
        return list(csv.DictReader(f))


def main():
    script_dir = Path(__file__).resolve().parent
    if len(sys.argv) > 1:
        csv_path = Path(sys.argv[1])
    else:
        csv_path = script_dir.parent.parent / "scanmark_benchmark_2026-12-28.csv"

    print(f"Loading: {csv_path}")
    rows = load_csv(csv_path)

    # Style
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

    # --- Group by distance ---
    dist_groups = {}
    for r in rows:
        d = int(r["distance_cm"])
        if d not in dist_groups:
            dist_groups[d] = {"total": 0, "success": 0, "adts": []}
        dist_groups[d]["total"] += 1
        if r["decode_success"] == "true":
            dist_groups[d]["success"] += 1
            dist_groups[d]["adts"].append(float(r["decode_time_ms"]))

    # --- Group by angle ---
    angle_groups = {}
    for r in rows:
        a = int(r["angle_deg"])
        if a not in angle_groups:
            angle_groups[a] = {"total": 0, "success": 0, "adts": []}
        angle_groups[a]["total"] += 1
        if r["decode_success"] == "true":
            angle_groups[a]["success"] += 1
            angle_groups[a]["adts"].append(float(r["decode_time_ms"]))

    # --- Figure: Two-panel BSR analysis ---
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.5), gridspec_kw={"wspace": 0.35})

    # Panel (a): BSR by Distance
    distances = sorted(dist_groups.keys())
    dist_bsr = [dist_groups[d]["success"] / dist_groups[d]["total"] * 100 for d in distances]
    dist_labels = [f"{d} cm\n(n={dist_groups[d]['total']})" for d in distances]

    bars1 = ax1.bar(dist_labels, dist_bsr, color="#555555", edgecolor="#222222", linewidth=0.8, width=0.5)
    ax1.axhline(85, color="#999999", linestyle=":", linewidth=1, label="Target: 85%")
    ax1.set_xlabel("Distance from Barcode")
    ax1.set_ylabel("Barcode Scanning Success Rate (%)")
    ax1.set_title("(a) Camera BSR by Distance")
    ax1.set_ylim(0, 110)
    ax1.yaxis.set_major_locator(ticker.MultipleLocator(20))
    ax1.legend(fontsize=9, frameon=True, edgecolor="#cccccc")

    # Add value labels on bars
    for bar, val in zip(bars1, dist_bsr):
        ax1.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 2,
                 f"{val:.0f}%", ha="center", va="bottom", fontsize=10, fontweight="bold")

    # Panel (b): BSR by Angle
    angles = sorted(angle_groups.keys())
    angle_bsr = [angle_groups[a]["success"] / angle_groups[a]["total"] * 100 for a in angles]
    angle_labels = [f"{a}\u00b0\n(n={angle_groups[a]['total']})" for a in angles]

    bars2 = ax2.bar(angle_labels, angle_bsr, color="#555555", edgecolor="#222222", linewidth=0.8, width=0.5)
    ax2.axhline(85, color="#999999", linestyle=":", linewidth=1, label="Target: 85%")
    ax2.set_xlabel("Scan Angle")
    ax2.set_ylabel("Barcode Scanning Success Rate (%)")
    ax2.set_title("(b) Camera BSR by Angle")
    ax2.set_ylim(0, 110)
    ax2.yaxis.set_major_locator(ticker.MultipleLocator(20))
    ax2.legend(fontsize=9, frameon=True, edgecolor="#cccccc")

    for bar, val in zip(bars2, angle_bsr):
        ax2.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 2,
                 f"{val:.0f}%", ha="center", va="bottom", fontsize=10, fontweight="bold")

    plt.tight_layout()

    out_dir = script_dir.parent.parent  # titi_thesis/
    chart_path = out_dir / "figures" / "figure_4_7_bsr_analysis.png"
    fig.savefig(chart_path, dpi=300, bbox_inches="tight")
    print(f"\nSaved: {chart_path}")
    plt.close()

    # --- Print summary stats ---
    all_success = [r for r in rows if r["decode_success"] == "true"]
    all_adts = [float(r["decode_time_ms"]) for r in all_success]
    all_apts = [float(r["apt_ms"]) for r in all_success]
    all_tcts = [float(r["tct_ms"]) for r in all_success]

    print(f"\nOverall Camera BSR: {len(all_success)}/{len(rows)} = {len(all_success)/len(rows)*100:.1f}%")
    print(f"Mean ADT: {statistics.mean(all_adts):.1f} ms")
    print(f"Mean APT: {statistics.mean(all_apts):.1f} ms")
    print(f"Mean TCT: {statistics.mean(all_tcts):.1f} ms, Median TCT: {statistics.median(all_tcts):.1f} ms")
    sorted_tcts = sorted(all_tcts)
    print(f"TCT Range: {min(all_tcts):.0f} - {max(all_tcts):.0f} ms")

    # P95
    n = len(sorted_tcts)
    idx_95 = 0.95 * (n - 1)
    lower = int(idx_95)
    frac = idx_95 - lower
    if lower + 1 < n:
        p95 = sorted_tcts[lower] + frac * (sorted_tcts[lower + 1] - sorted_tcts[lower])
    else:
        p95 = sorted_tcts[lower]
    print(f"TCT P95: {p95:.0f} ms")

    print("\nBy distance:")
    for d in distances:
        g = dist_groups[d]
        bsr = g["success"] / g["total"] * 100
        adt = statistics.mean(g["adts"]) if g["adts"] else float("nan")
        print(f"  {d} cm: {g['success']}/{g['total']} = {bsr:.0f}%, ADT = {adt:.0f} ms")

    print("By angle:")
    for a in angles:
        g = angle_groups[a]
        bsr = g["success"] / g["total"] * 100
        adt = statistics.mean(g["adts"]) if g["adts"] else float("nan")
        print(f"  {a} deg: {g['success']}/{g['total']} = {bsr:.0f}%, ADT = {adt:.0f} ms")


if __name__ == "__main__":
    main()
