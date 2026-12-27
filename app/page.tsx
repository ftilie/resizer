import { LandingSections } from "./components/Landing";
import { FeaturedSampleProvider } from "./components/Landing/FeaturedSample";
import { Resizer } from "./components/Resizer";

export default function Home() {
  return (
    <FeaturedSampleProvider>
      <Resizer>
        <LandingSections />
      </Resizer>
    </FeaturedSampleProvider>
  );
}
