// Lightweight column chart built with plain CSS (no chart library needed).
export default function BarChart({ data, height = 220, format = (v) => v }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const labelEvery = Math.ceil(data.length / 8);

  return (
    <div className="bar-chart" style={{ height }} role="img" aria-label="Bar chart">
      {data.map((d, i) => (
        <div className="bar-col" key={`${d.label}-${i}`} title={`${d.label}: ${format(d.value)}`}>
          <div className="bar-track">
            <div className="bar" style={{ height: `${(d.value / max) * 100}%` }} />
          </div>
          <span className="bar-label">{i % labelEvery === 0 ? d.label : ''}</span>
        </div>
      ))}
    </div>
  );
}
