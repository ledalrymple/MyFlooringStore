export default function SalesSpecials() {
  return (
    <main>
      <div className="rounded-xl border shadow-sm bg-white/50 p-4 sm:p-6">
        <div className="page-content">
          <h1>Sales & Specials</h1>
          <p>Exclusive flooring deals - limited time only!</p>

          <div className="product-grid">
            <div className="rounded-xl border shadow-sm bg-white/50 p-4 sm:p-6">
              <h3>Luxury Vinyl Plank</h3>
              <p>
                Starting at <strong>$1.79/sq.ft</strong>
                <br />
                Waterproof - Multiple colors available
              </p>
              <p className="fun-fact">Most Popular Deal</p>
            </div>

            <div className="rounded-xl border shadow-sm bg-white/50 p-4 sm:p-6">
              <h3>Carpet Clearance</h3>
              <p>
                Up to <strong>40% off</strong>
                <br />
                Premium stain-resistant carpet
              </p>
              <p className="fun-fact">While Supplies Last</p>
            </div>

            <div className="rounded-xl border shadow-sm bg-white/50 p-4 sm:p-6">
              <h3>Tile & Stone</h3>
              <p>
                From <strong>$1.49/sq.ft</strong>
                <br />
                Porcelain - Ceramic - Modern Styles
              </p>
              <p className="fun-fact">Best Value</p>
            </div>
          </div>
        </div>

        <div className="btn-group">
          <a href="/login" className="btn">
            Browse Our Products
          </a>
        </div>
      </div>
    </main>
  );
}




