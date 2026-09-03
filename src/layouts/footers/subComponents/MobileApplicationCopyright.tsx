import { getCurrentYear } from '@/utils/getCurrentYear';
import Link from 'next/link';

const MobileApplicationCopyright = () => {
    return (
        <div className="tp-copyright-app-area tp-copyright-2-border app-copyright-border">
            <div className="container container-1430">
                <div className="row align-items-center">
                    <div className="col-12">
                        <div className="app-copyright-text text-center z-index-1">
                            <p>© {getCurrentYear()} Copyrights by Clay Space Ceramic Center. All rights reserved. <Link href="#">Clay Space</Link></p>
                        </div>
                    </div>
                </div>
            </div>
        </div> 
    );
};

export default MobileApplicationCopyright;